import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// admin/server 目录，.env 中的相对路径均以此为基准
const SERVER_ROOT = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

export function resolveServerRelative(target, fallback) {
  const value = target || fallback;
  if (!value) return undefined;
  return path.isAbsolute(value) ? value : path.resolve(SERVER_ROOT, value);
}

const contentDir = resolveServerRelative(process.env.CONTENT_DIR, '../../content');
const prepackedDir = resolveServerRelative(process.env.PREPACKED_DIR, '../../prepacked');
const buildDataDir = resolveServerRelative(process.env.BUILD_DATA_DIR, '../../build-data');

// 把 .env 中的相对路径规范化为绝对路径，避免子进程（content:scan 等）基于错误 cwd 解析
process.env.CONTENT_DIR = contentDir;
process.env.PREPACKED_DIR = prepackedDir;
process.env.BUILD_DATA_DIR = buildDataDir;

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  adminPassword: process.env.ADMIN_PASSWORD || 'admin',
  sessionSecret: process.env.SESSION_SECRET || 'coursesharing-admin-secret',
  contentDir,
  prepackedDir,
  buildDataDir,
  stateDir: path.join(buildDataDir, 'state'),
  stateIndexPath: path.join(buildDataDir, 'state', 'index.json'),
  stateCoursesDir: path.join(buildDataDir, 'state', 'courses'),
  prepackedStatePath: path.join(buildDataDir, 'state', 'prepacked.json'),
  eventsDir: path.join(buildDataDir, 'events'),
  uploadMaxSize: parseInt(process.env.UPLOAD_MAX_SIZE || '209715200', 10),
  uploadAllowTypes: process.env.UPLOAD_ALLOW_TYPES || '*',
};
