import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { recordChange, hashString } from './history.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../..');
const DOCS_DIR = path.join(PROJECT_ROOT, 'frontend/docs');

const PAGES = [
  { name: 'index', title: '首页', path: 'index.md' },
  { name: 'guide', title: '使用指南', path: 'guide/index.md' },
  { name: 'contribute', title: '贡献指南', path: 'contribute/index.md' },
  { name: 'thanks', title: '致谢', path: 'thanks/index.md' },
];

export function listPages() {
  return PAGES;
}

export function getPage(name) {
  const page = PAGES.find(p => p.name === name);
  if (!page) return null;
  const filePath = path.join(DOCS_DIR, page.path);
  if (!fs.existsSync(filePath)) return null;
  return {
    name: page.name,
    title: page.title,
    content: fs.readFileSync(filePath, 'utf8'),
  };
}

export function updatePage(name, content) {
  const page = PAGES.find(p => p.name === name);
  if (!page) return { error: '页面不存在', status: 404 };
  const filePath = path.join(DOCS_DIR, page.path);
  const beforeContent = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  recordChange({
    action: 'page_updated',
    course: null,
    path: page.path,
    targetType: 'page',
    before: { name, length: beforeContent.length, hash: hashString(beforeContent) },
    after: { name, length: content.length, hash: hashString(content) }
  });
  return { success: true };
}
