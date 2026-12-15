import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.resolve(__dirname, '../../../../server/logs');

function parseDate(line) {
  const m = line.match(/^\[(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function countByDate(filePath) {
  const counts = {};
  try {
    if (!fs.existsSync(filePath)) return counts;
    const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
    for (const line of lines) {
      const date = parseDate(line);
      if (date) counts[date] = (counts[date] || 0) + 1;
    }
  } catch { /* 文件不存在或不可读 */ }
  return counts;
}

export function getDailyStats(days = 30) {
  const downloads = countByDate(path.join(LOG_DIR, 'download.log'));
  const visits = countByDate(path.join(LOG_DIR, 'access.log'));

  // 生成日期序列
  const dates = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() + (8 * 60 * 60 * 1000) - i * 86400000);
    dates.push(d.toISOString().slice(0, 10));
  }

  return dates.map((date) => ({
    date,
    visits: visits[date] || 0,
    downloads: downloads[date] || 0,
  }));
}
