import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

const DEFAULTS = { title: '', code: '', category: 'Other', rank: '0' };

export function createReadme(dir, { title, code, category, rank, comment }) {
  const lines = [
    '---',
    `title: "${title}"`,
    `code: "${code}"`,
    `category: "${category}"`,
    `rank: ${rank}`,
    '---',
    '',
    `# ${title}`,
    '',
  ];
  if (comment && comment.trim()) {
    lines.push(comment.trim());
    lines.push('');
  }
  fs.writeFileSync(path.join(dir, 'README.md'), lines.join('\n'));
}

export function readReadme(dir) {
  const filePath = path.join(dir, 'README.md');
  if (!fs.existsSync(filePath)) {
    return { data: { ...DEFAULTS }, content: '' };
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = matter(raw);
  return { data: { ...DEFAULTS, ...parsed.data }, content: (parsed.content || '').trim() };
}

export function writeReadme(dir, frontmatterData, bodyContent) {
  const existing = readReadme(dir);
  const merged = { ...existing.data, ...frontmatterData };
  const lines = [
    '---',
    `title: "${merged.title}"`,
    `code: "${merged.code}"`,
    `category: "${merged.category}"`,
    `rank: ${merged.rank}`,
    '---',
    '',
  ];
  if (bodyContent && bodyContent.trim()) {
    lines.push(bodyContent.trim());
    lines.push('');
  }
  fs.writeFileSync(path.join(dir, 'README.md'), lines.join('\n'));
}
