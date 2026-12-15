import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { resolveSafe } from '../utils/path.js';
import { getContentDir } from './course.js';
import { recordChange, sha256 } from './history.js';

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

function describeItem(target, itemPath) {
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    let fileCount = 0;
    let totalSize = 0;
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          fileCount++;
          totalSize += fs.statSync(full).size;
        }
      }
    };
    walk(target);
    return { path: itemPath, itemType: 'directory', fileCount, totalSize };
  }
  return { path: itemPath, itemType: 'file', size: stat.size };
}

export function mkdir(courseName, dirPath) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir) return { error: '课程不存在', status: 404 };

  const newDir = resolveSafe(courseDir, dirPath);
  if (!newDir) return { error: '禁止访问', status: 403 };
  if (fs.existsSync(newDir)) return { error: '目录已存在', status: 409 };

  fs.mkdirSync(newDir, { recursive: true });
  recordChange({
    action: 'folder_created',
    course: courseName,
    path: dirPath,
    targetType: 'folder',
    before: null,
    after: { path: dirPath, itemType: 'directory' }
  });
  return { success: true, status: 201 };
}

export function deleteItem(courseName, itemPath) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir || !fs.existsSync(courseDir)) return { error: '课程不存在', status: 404 };

  const target = resolveSafe(courseDir, itemPath);
  if (!target || target === courseDir) return { error: '禁止访问', status: 403 };
  if (!fs.existsSync(target)) return { error: '文件/目录不存在', status: 404 };

  const before = describeItem(target, itemPath);
  fs.rmSync(target, { recursive: true });
  recordChange({
    action: before.itemType === 'directory' ? 'folder_deleted' : 'file_deleted',
    course: courseName,
    path: itemPath,
    targetType: before.itemType === 'directory' ? 'folder' : 'file',
    before,
    after: null
  });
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

  const oldStat = fs.statSync(oldTarget);
  const itemType = oldStat.isDirectory() ? 'directory' : 'file';
  fs.renameSync(oldTarget, newTarget);
  recordChange({
    action: itemType === 'directory' ? 'folder_renamed' : 'file_renamed',
    course: courseName,
    path: newPath,
    targetType: itemType === 'directory' ? 'folder' : 'file',
    before: { path: oldPath, itemType },
    after: { path: newPath, itemType },
    details: { oldPath, newPath }
  });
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
  const itemPath = dirPath ? `${dirPath}/${file.originalname}` : file.originalname;
  let before = null;
  if (fs.existsSync(destPath)) {
    const stat = fs.statSync(destPath);
    if (stat.isDirectory()) {
      return { error: '同名文件夹已存在', status: 409 };
    }
    before = {
      path: itemPath,
      size: stat.size,
      hash: sha256(fs.readFileSync(destPath))
    };
  }
  fs.writeFileSync(destPath, file.buffer);
  recordChange({
    action: before ? 'file_overwritten' : 'file_uploaded',
    course: courseName,
    path: itemPath,
    targetType: 'file',
    before,
    after: {
      path: itemPath,
      size: file.buffer.length,
      hash: sha256(file.buffer)
    }
  });
  return { success: true, status: 201 };
}

function normalizeZipEntryName(entryName) {
  return String(entryName || '')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '');
}

function isIgnoredZipEntry(entryName) {
  if (entryName.startsWith('__MACOSX/') || entryName.startsWith('__MACOSX\\')) return true;
  const basename = entryName.split('/').pop();
  return basename === '.DS_Store' || basename === 'Thumbs.db' || basename === 'README.md';
}

/**
 * 校验 ZIP 结构：拒绝所有有效文件都位于同一个顶层文件夹内的压缩包，
 * 这种结构解压到 content/<课程名>/ 下会形成 <课程名>/<课程名>/ 嵌套。
 */
export function validateZipStructure(zipBuffer) {
  let zip;
  try {
    zip = new AdmZip(zipBuffer);
  } catch {
    return { error: '无法解压此压缩包', status: 422 };
  }

  const validEntries = [];
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    const entryName = normalizeZipEntryName(entry.entryName);
    if (!entryName || isIgnoredZipEntry(entryName)) continue;
    validEntries.push(entryName);
  }

  if (validEntries.length === 0) {
    return { error: '压缩包中没有可导入的文件', status: 422 };
  }

  const topLevelEntries = new Set(validEntries.map(name => name.split('/')[0]));
  if (topLevelEntries.size === 1) {
    const [onlyRoot] = topLevelEntries;
    const hasNestedEntries = validEntries.some(name => name.includes('/'));
    if (hasNestedEntries) {
      return {
        error: `压缩包结构不正确：所有文件都位于单个顶层文件夹“${onlyRoot}/”内，解压后会形成 <课程名>/<课程名>/ 嵌套。请进入该文件夹，选中里面的内容文件夹或文件后重新压缩（不要压缩整个外层文件夹）。`,
        status: 422
      };
    }
  }

  return { success: true };
}

export function extractZip(courseName, zipBuffer) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, courseName);
  if (!courseDir || !fs.existsSync(courseDir)) {
    return { error: '课程不存在', status: 404 };
  }

  const validation = validateZipStructure(zipBuffer);
  if (validation.error) {
    return validation;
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

    const entryName = normalizeZipEntryName(entry.entryName);
    if (!entryName) continue;
    if (isIgnoredZipEntry(entryName)) continue;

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
