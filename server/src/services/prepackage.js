import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config, resolveServerRelative } from '../config.js';
import {
  getPrepackedStatePath,
  readJson,
  writeJsonAtomic
} from './history.js';

const SCHEMA_VERSION = 2;

function getContentDir() {
  if (process.env.CONTENT_DIR) return resolveServerRelative(process.env.CONTENT_DIR);
  return config.contentDir;
}

function getPrepackedDir() {
  if (process.env.PREPACKED_DIR) return resolveServerRelative(process.env.PREPACKED_DIR);
  return config.prepackedDir;
}

export function prepackageCourse(courseName) {
  return repackageCourse(courseName);
}

export function prepackageAfterFileChange(courseName) {
  return repackageCourse(courseName);
}

function repackageCourse(courseName) {
  const contentDir = getContentDir();
  const prepackedDir = getPrepackedDir();
  const courseDir = path.join(contentDir, courseName);

  if (!fs.existsSync(courseDir)) return;

  try {
    if (!fs.existsSync(prepackedDir)) {
      fs.mkdirSync(prepackedDir, { recursive: true });
    }

    const statePath = getPrepackedStatePath();
    const state = readJson(statePath, {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      items: {}
    });
    state.schemaVersion = SCHEMA_VERSION;
    state.items = state.items || {};

    let changed = false;

    // --- 课程级 ZIP：无变化则跳过 ---
    const courseZipKey = `${courseName}.zip`;
    const courseZip = path.join(prepackedDir, courseZipKey);
    const courseFingerprint = computeFolderFingerprint(courseDir);
    const existingCourse = state.items[courseZipKey];
    const courseNeedsRepack = !fs.existsSync(courseZip)
      || !existingCourse
      || existingCourse.sourceHash !== courseFingerprint;

    if (courseNeedsRepack) {
      zipFolder(contentDir, courseName, courseZip);
      state.items[courseZipKey] = {
        size: fs.statSync(courseZip).size,
        fileCount: countFiles(courseDir),
        sourceHash: courseFingerprint,
        builtAt: new Date().toISOString()
      };
      changed = true;
    }

    // --- 一级子文件夹 ZIP：逐个按指纹判断是否重建 ---
    const subZipDir = path.join(prepackedDir, courseName);
    const existingSubDirs = new Set();

    for (const item of fs.readdirSync(courseDir, { withFileTypes: true })) {
      if (!item.isDirectory()) continue;
      existingSubDirs.add(item.name);
      if (!fs.existsSync(subZipDir)) fs.mkdirSync(subZipDir, { recursive: true });

      const subZipKey = `${courseName}/${item.name}.zip`;
      const subZip = path.join(subZipDir, `${item.name}.zip`);
      const subDir = path.join(courseDir, item.name);
      const subFingerprint = computeFolderFingerprint(subDir);
      const existingSub = state.items[subZipKey];
      const subNeedsRepack = !fs.existsSync(subZip)
        || !existingSub
        || existingSub.sourceHash !== subFingerprint;

      if (subNeedsRepack) {
        try {
          zipFolder(courseDir, item.name, subZip);
          state.items[subZipKey] = {
            size: fs.statSync(subZip).size,
            fileCount: countFiles(subDir),
            sourceHash: subFingerprint,
            builtAt: new Date().toISOString()
          };
          changed = true;
        } catch (e) {
          console.error(`[prepackage] 子文件夹打包失败 (${courseName}/${item.name}):`, e.message);
        }
      }
    }

    // 清理已不存在的子文件夹 ZIP 与状态
    if (fs.existsSync(subZipDir)) {
      for (const file of fs.readdirSync(subZipDir)) {
        if (!file.endsWith('.zip')) continue;
        const childName = file.slice(0, -4);
        if (!existingSubDirs.has(childName)) {
          fs.unlinkSync(path.join(subZipDir, file));
          delete state.items[`${courseName}/${file}`];
          changed = true;
        }
      }
    }

    if (changed || !fs.existsSync(statePath)) {
      state.generatedAt = new Date().toISOString();
      writeJsonAtomic(statePath, state);
    }
  } catch (err) {
    console.error(`[prepackage] 预打包失败 (${courseName}):`, err.message);
  }
}

function zipFolder(sourceDir, folderName, outputPath) {
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  const command = `cd "${sourceDir}" && zip -r "${outputPath}" "${folderName}/"`;
  execSync(command, { stdio: 'pipe' });
}

function walkFiles(dirPath, basePath, result) {
  for (const item of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, item.name);
    if (item.isDirectory()) {
      walkFiles(fullPath, basePath, result);
    } else if (item.isFile()) {
      const stat = fs.statSync(fullPath);
      result.push({
        relPath: path.relative(basePath, fullPath).replace(/\\/g, '/'),
        mtimeMs: stat.mtimeMs,
        size: stat.size
      });
    }
  }
}

function computeFolderFingerprint(folderPath) {
  if (!fs.existsSync(folderPath)) return '';
  const entries = [];
  walkFiles(folderPath, folderPath, entries);
  const parts = entries.map(e => `${e.relPath}:${e.mtimeMs}:${e.size}`);
  parts.sort();
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex');
}

function countFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let count = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
      else if (entry.isFile() && entry.name !== 'README.md') count++;
    }
  };
  walk(dirPath);
  return count;
}
