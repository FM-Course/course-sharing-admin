import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';

export function prepackageCourse(courseName) {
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

    updateManifestSizes(courseName);
  } catch (err) {
    console.error(`[prepackage] 预打包失败 (${courseName}):`, err.message);
  }
}

export function prepackageAfterFileChange(courseName, filePath) {
  const contentDir = config.contentDir;
  const prepackedDir = config.prepackedDir;
  const courseDir = path.join(contentDir, courseName);

  if (!fs.existsSync(courseDir)) return;

  try {
    if (!fs.existsSync(prepackedDir)) {
      fs.mkdirSync(prepackedDir, { recursive: true });
    }

    // 重新打包课程级
    const courseZip = path.join(prepackedDir, `${courseName}.zip`);
    execSync(`cd "${contentDir}" && zip -r "${courseZip}" "${courseName}/"`, { stdio: 'pipe' });

    // 重新打包所有一级子文件夹
    repackageAllSubfolders(courseName, contentDir, prepackedDir);

    updateManifestSizes(courseName);
  } catch (err) {
    console.error(`[prepackage] 增量预打包失败 (${courseName}):`, err.message);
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

function updateManifestSizes(courseName) {
  const manifestPath = config.manifestPath;
  if (!fs.existsSync(manifestPath)) return;

  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const prepackedDir = config.prepackedDir;
    const courseNode = manifest.courses?.[courseName];
    if (!courseNode) return;

    // 课程级
    const courseZip = path.join(prepackedDir, `${courseName}.zip`);
    if (fs.existsSync(courseZip)) {
      courseNode.prepackage = courseNode.prepackage || {};
      courseNode.prepackage.size = fs.statSync(courseZip).size;
    }

    // 一级子文件夹
    const children = courseNode.children || {};
    for (const [childName, childNode] of Object.entries(children)) {
      if (childNode.type !== 'folder') continue;
      const subZip = path.join(prepackedDir, courseName, `${childName}.zip`);
      if (fs.existsSync(subZip)) {
        childNode.prepackage = childNode.prepackage || {};
        childNode.prepackage.size = fs.statSync(subZip).size;
      }
    }

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 4));
  } catch (err) {
    console.error('[prepackage] manifest 更新失败:', err.message);
  }
}
