import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { resolveSafe } from '../utils/path.js';
import { getContentDir } from './course.js';

export function listFiles(courseName, subpath = '') {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir || !fs.existsSync(courseDir)) return { error: '课程不存在', status: 404 };

  const targetDir = subpath ? resolveSafe(courseDir, subpath) : courseDir;
  if (!targetDir) return { error: '禁止访问', status: 403 };
  if (!fs.existsSync(targetDir)) return { error: '目录不存在', status: 404 };

  const items = fs.readdirSync(targetDir, { withFileTypes: true });
  const folders = items.filter(i => i.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  const files = items.filter(i => i.isFile()).sort((a, b) => a.name.localeCompare(b.name));

  const result = [];
  for (const f of folders) {
    result.push({ name: f.name, type: 'directory', path: subpath ? `${subpath}/${f.name}` : f.name });
  }
  for (const f of files) {
    if (f.name === 'README.md') continue;
    const fullPath = path.join(targetDir, f.name);
    result.push({
      name: f.name,
      type: 'file',
      path: subpath ? `${subpath}/${f.name}` : f.name,
      size: fs.statSync(fullPath).size,
    });
  }
  return { data: result };
}

export function mkdir(courseName, dirPath) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir) return { error: '课程不存在', status: 404 };

  const newDir = resolveSafe(courseDir, dirPath);
  if (!newDir) return { error: '禁止访问', status: 403 };
  if (fs.existsSync(newDir)) return { error: '目录已存在', status: 409 };

  fs.mkdirSync(newDir, { recursive: true });
  return { success: true, status: 201 };
}

export function deleteItem(courseName, itemPath) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir || !fs.existsSync(courseDir)) return { error: '课程不存在', status: 404 };

  const target = resolveSafe(courseDir, itemPath);
  if (!target || target === courseDir) return { error: '禁止访问', status: 403 };
  if (!fs.existsSync(target)) return { error: '文件/目录不存在', status: 404 };

  fs.rmSync(target, { recursive: true });
  return { success: true, status: 200 };
}

export function renameItem(courseName, oldPath, newPath) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir) return { error: '课程不存在', status: 404 };

  const oldTarget = resolveSafe(courseDir, oldPath);
  if (!oldTarget || oldTarget === courseDir) return { error: '禁止访问', status: 403 };
  if (!fs.existsSync(oldTarget)) return { error: '文件/目录不存在', status: 404 };

  const newTarget = resolveSafe(courseDir, newPath);
  if (!newTarget || newTarget === courseDir) return { error: '禁止访问', status: 403 };
  if (fs.existsSync(newTarget)) return { error: '目标已存在', status: 409 };

  fs.renameSync(oldTarget, newTarget);
  return { success: true, status: 200 };
}

export function uploadFile(courseName, dirPath, file) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir) return { error: '课程不存在', status: 404 };

  const targetDir = dirPath ? resolveSafe(courseDir, dirPath) : courseDir;
  if (!targetDir) return { error: '禁止访问', status: 403 };
  if (!fs.existsSync(targetDir)) return { error: '目录不存在', status: 404 };

  // 安全检查文件名
  if (file.originalname.includes('..') || file.originalname.includes('/') || file.originalname.includes('\\')) {
    return { error: '文件名包含非法字符', status: 403 };
  }

  const destPath = path.join(targetDir, file.originalname);
  fs.writeFileSync(destPath, file.buffer);
  return { success: true, status: 201 };
}

export function extractZip(courseName, zipBuffer) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir || !fs.existsSync(courseDir)) {
    return { error: '课程不存在', status: 404 };
  }

  const warnings = [];
  let extracted = 0;

  let zip;
  try {
    zip = new AdmZip(zipBuffer);
  } catch {
    return { error: '无法解压此压缩包', status: 422 };
  }

  const entries = zip.getEntries();
  for (const entry of entries) {
    if (entry.isDirectory) continue;

    const entryName = entry.entryName;

    if (entryName.startsWith('__MACOSX/') || entryName.startsWith('__MACOSX\\')) continue;
    const basename = entryName.split('/').pop();
    if (basename === '.DS_Store' || basename === 'Thumbs.db') continue;
    if (basename === 'README.md') continue;

    if (entryName.includes('..') || entryName.includes('\\')) {
      warnings.push(`跳过潜在路径穿越: ${entryName}`);
      continue;
    }

    const destPath = resolveSafe(courseDir, entryName);
    if (!destPath) {
      warnings.push(`跳过非法路径: ${entryName}`);
      continue;
    }

    const parentDir = path.dirname(destPath);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }

    fs.writeFileSync(destPath, entry.getData());
    extracted++;
  }

  return { success: true, extracted, warnings };
}
