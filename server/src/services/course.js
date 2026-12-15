import fs from 'fs';
import path from 'path';
import { resolveSafe } from '../utils/path.js';
import { readReadme, writeReadme, createReadme } from './readme.js';
import { extractZip, validateZipStructure } from './file.js';
import { config, resolveServerRelative } from '../config.js';
import { recordChange, hashString } from './history.js';

const VALID_CATEGORIES = ['MR', 'ME', 'FE', 'GE', 'UC', 'Other'];

const CATEGORY_MAJOR = { MR: 1, ME: 2, FE: 3, GE: 4, UC: 5, Other: 6 };

export function getNextRank(category, grade) {
  const major = CATEGORY_MAJOR[category] || 6;
  const prefix = `${major}.${grade}.`;
  const courses = listCourses();
  let maxPatch = 0;
  for (const c of courses) {
    if (c.rank && String(c.rank).startsWith(prefix)) {
      const patch = parseInt(String(c.rank).split('.')[2]) || 0;
      if (patch > maxPatch) maxPatch = patch;
    }
  }
  return `${major}.${grade}.${maxPatch + 1}`;
}

export function getContentDir() {
  if (process.env.CONTENT_DIR) {
    return resolveServerRelative(process.env.CONTENT_DIR);
  }
  return config.contentDir;
}

function countFiles(dir) {
  let count = 0;
  if (!fs.existsSync(dir)) return count;
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        walk(path.join(d, entry.name));
      } else if (entry.isFile() && entry.name !== 'README.md') {
        count++;
      }
    }
  }
  walk(dir);
  return count;
}

export function listCourses() {
  const contentDir = getContentDir();
  if (!fs.existsSync(contentDir)) return [];
  const items = fs.readdirSync(contentDir, { withFileTypes: true });
  const courses = [];

  for (const item of items) {
    if (!item.isDirectory()) continue;
    const courseDir = path.join(contentDir, item.name);
    const readme = readReadme(courseDir);
    courses.push({
      name: item.name,
      title: readme.data.title || item.name,
      code: readme.data.code || '',
      category: readme.data.category || 'Other',
      rank: readme.data.rank || '0',
      fileCount: countFiles(courseDir),
    });
  }
  courses.sort((a, b) => compareRank(a.rank, b.rank));
  return courses;
}

function compareRank(a, b) {
  const pa = String(a || '0').split('.').map(Number);
  const pb = String(b || '0').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

function buildTree(dir, prefix = '') {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  const items = fs.readdirSync(dir, { withFileTypes: true });
  const folders = items.filter(i => i.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  const files = items.filter(i => i.isFile()).sort((a, b) => a.name.localeCompare(b.name));
  const buildPath = (name) => (prefix ? `${prefix}/${name}` : name);

  for (const f of folders) {
    const itemPath = buildPath(f.name);
    result.push({
      name: f.name,
      type: 'directory',
      path: itemPath,
      children: buildTree(path.join(dir, f.name), itemPath),
    });
  }
  for (const f of files) {
    if (f.name === 'README.md') continue;
    const fullPath = path.join(dir, f.name);
    try {
      result.push({
        name: f.name,
        type: 'file',
        path: buildPath(f.name),
        size: fs.statSync(fullPath).size,
      });
    } catch { /* skip */ }
  }
  return result;
}

export function getCourse(name) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, name);
  if (!courseDir || !fs.existsSync(courseDir)) return null;

  const readme = readReadme(courseDir);
  return {
    name,
    title: readme.data.title,
    code: readme.data.code,
    category: readme.data.category,
    rank: readme.data.rank,
    readmeContent: readme.content,
    fileTree: buildTree(courseDir),
  };
}

export function createCourse({ name, title, code, category, grade, comment, zipBuffer }) {
  if (!name || !title || !code) {
    return { error: '课程名称、标题和代码为必填项', status: 422 };
  }
  if (name.trim() === '' || name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.includes('..')) {
    return { error: '课程名称包含非法字符', status: 422 };
  }
  if (!VALID_CATEGORIES.includes(category)) {
    return { error: `无效的课程分类: ${category}`, status: 422 };
  }
  if (grade !== undefined && (!Number.isInteger(grade) || grade < 1 || grade > 6)) {
    return { error: '修读年级必须为 1-6 的整数', status: 422 };
  }

  const rank = grade !== undefined ? getNextRank(category, grade) : '0';

  const contentDir = getContentDir();
  const courseDir = path.join(contentDir, name);
  if (fs.existsSync(courseDir)) {
    return { error: '课程目录已存在', status: 409 };
  }

  if (zipBuffer) {
    const zipValidation = validateZipStructure(zipBuffer);
    if (zipValidation.error) {
      return zipValidation;
    }
  }

  fs.mkdirSync(courseDir, { recursive: true });
  createReadme(courseDir, { title, code, category, rank, comment: comment || '' });

  let extractResult = null;
  if (zipBuffer) {
    extractResult = extractZip(name, zipBuffer);
  }

  const after = {
    name,
    title,
    code,
    category,
    rank,
    comment: comment || '',
    fileCount: countFiles(courseDir),
    zipExtracted: extractResult ? extractResult.extracted : null
  };
  recordChange({
    action: 'course_created',
    course: name,
    path: name,
    targetType: 'course',
    before: null,
    after
  });

  if (extractResult) {
    return {
      success: true,
      status: 201,
      rank,
      extracted: extractResult.extracted,
      warnings: extractResult.warnings || [],
      ...(extractResult.error ? { zipError: extractResult.error } : {}),
    };
  }

  return { success: true, status: 201, rank };
}

export function updateCourse(name, { title, code, category, grade }) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, name);
  if (!courseDir || !fs.existsSync(courseDir)) {
    return { error: '课程不存在', status: 404 };
  }
  if (category && !VALID_CATEGORIES.includes(category)) {
    return { error: `无效的课程分类: ${category}`, status: 422 };
  }
  if (grade !== undefined && (!Number.isInteger(grade) || grade < 1 || grade > 6)) {
    return { error: '修读年级必须为 1-6 的整数', status: 422 };
  }

  const existing = readReadme(courseDir);
  const merged = { ...existing.data };
  if (title !== undefined) merged.title = title;
  if (code !== undefined) merged.code = code;

  // 如果分类或年级有变化，重新计算 rank
  const newCategory = category !== undefined ? category : existing.data.category;
  const newGrade = grade !== undefined ? grade : parseInt((existing.data.rank || '0').split('.')[1]) || 0;
  const catChanged = category !== undefined && category !== existing.data.category;
  const gradeChanged = grade !== undefined && newGrade !== (parseInt((existing.data.rank || '0').split('.')[1]) || 0);
  if (catChanged || gradeChanged) {
    merged.category = newCategory;
    merged.rank = getNextRank(newCategory, newGrade);
  } else {
    if (category !== undefined) merged.category = category;
  }

  const beforeMeta = { ...existing.data };
  writeReadme(courseDir, merged, existing.content);
  recordChange({
    action: 'course_updated',
    course: name,
    path: name,
    targetType: 'course',
    before: beforeMeta,
    after: { ...merged }
  });
  return { success: true, status: 200, rank: merged.rank };
}

export function deleteCourse(name) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, name);
  if (!courseDir || !fs.existsSync(courseDir)) {
    return { error: '课程不存在', status: 404 };
  }
  const readme = readReadme(courseDir);
  const before = {
    name,
    title: readme.data.title,
    code: readme.data.code,
    category: readme.data.category,
    rank: readme.data.rank,
    fileCount: countFiles(courseDir)
  };
  fs.rmSync(courseDir, { recursive: true });
  recordChange({
    action: 'course_deleted',
    course: name,
    path: name,
    targetType: 'course',
    before,
    after: null
  });
  return { success: true, status: 200 };
}

export function updateCourseComment(name, content) {
  const contentDir = getContentDir();
  const courseDir = resolveSafe(contentDir, name);
  if (!courseDir || !fs.existsSync(courseDir)) {
    return { error: '课程不存在', status: 404 };
  }
  const existing = readReadme(courseDir);
  const before = {
    length: existing.content.length,
    hash: hashString(existing.content)
  };
  writeReadme(courseDir, existing.data, content);
  recordChange({
    action: 'course_readme_updated',
    course: name,
    path: 'README.md',
    targetType: 'readme',
    before,
    after: { length: content.length, hash: hashString(content) }
  });
  return { success: true, status: 200 };
}
