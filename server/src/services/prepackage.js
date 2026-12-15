import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config.js';
import {
  getPrepackedStatePath,
  readJson,
  writeJsonAtomic
} from './history.js';

const SCHEMA_VERSION = 2;

export function prepackageCourse(courseName) {
  return repackageCourse(courseName);
}

export function prepackageAfterFileChange(courseName) {
  return repackageCourse(courseName);
}

function repackageCourse(courseName) {
  const contentDir = config.contentDir;
  const prepackedDir = config.prepackedDir;
  const courseDir = path.join(contentDir, courseName);

  if (!fs.existsSync(courseDir)) return;

  try {
    if (!fs.existsSync(prepackedDir)) {
      fs.mkdirSync(prepackedDir, { recursive: true });
    }

    // 课程级 ZIP
    const courseZip = path.join(prepackedDir, `${courseName}.zip`);
    execSync(`cd "${contentDir}" && zip -r "${courseZip}" "${courseName}/"`, { stdio: 'pipe' });

    // 一级子文件夹 ZIP
    repackageAllSubfolders(courseName, contentDir, prepackedDir);

    updatePrepackedState(courseName, contentDir, prepackedDir);
  } catch (err) {
    console.error(`[prepackage] 预打包失败 (${courseName}):`, err.message);
  }
}

function repackageAllSubfolders(courseName, contentDir, prepackedDir) {
  const courseDir = path.join(contentDir, courseName);
  const items = fs.readdirSync(courseDir, { withFileTypes: true });
  const subZipDir = path.join(prepackedDir, courseName);
  if (!fs.existsSync(subZipDir)) {
    fs.mkdirSync(subZipDir, { recursive: true });
  }

  for (const item of items) {
    if (!item.isDirectory()) continue;
    const subZip = path.join(subZipDir, `${item.name}.zip`);
    try {
      execSync(`cd "${courseDir}" && zip -r "${subZip}" "${item.name}/"`, { stdio: 'pipe' });
    } catch (e) {
      console.error(`[prepackage] 子文件夹打包失败 (${courseName}/${item.name}):`, e.message);
    }
  }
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

function updatePrepackedState(courseName, contentDir, prepackedDir) {
  const statePath = getPrepackedStatePath();
  const state = readJson(statePath, {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    items: {}
  });
  state.schemaVersion = SCHEMA_VERSION;
  state.items = state.items || {};

  const courseDir = path.join(contentDir, courseName);
  const courseZip = path.join(prepackedDir, `${courseName}.zip`);
  if (fs.existsSync(courseZip)) {
    state.items[`${courseName}.zip`] = {
      size: fs.statSync(courseZip).size,
      fileCount: countFiles(courseDir),
      sourceHash: computeFolderFingerprint(courseDir),
      builtAt: new Date().toISOString()
    };
  }

  const subZipDir = path.join(prepackedDir, courseName);
  if (fs.existsSync(subZipDir)) {
    for (const file of fs.readdirSync(subZipDir)) {
      if (!file.endsWith('.zip')) continue;
      const childName = file.slice(0, -4);
      const subZipPath = path.join(subZipDir, file);
      const subDir = path.join(courseDir, childName);
      if (!fs.existsSync(subDir)) continue;
      state.items[`${courseName}/${file}`] = {
        size: fs.statSync(subZipPath).size,
        fileCount: countFiles(subDir),
        sourceHash: computeFolderFingerprint(subDir),
        builtAt: new Date().toISOString()
      };
    }
  }

  state.generatedAt = new Date().toISOString();
  writeJsonAtomic(statePath, state);
}
