import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config.js';

const SCHEMA_VERSION = 2;

export function getBuildDataDir() {
  return process.env.BUILD_DATA_DIR
    ? path.resolve(process.env.BUILD_DATA_DIR)
    : config.buildDataDir;
}

export function getStateIndexPath() {
  return path.join(getBuildDataDir(), 'state', 'index.json');
}

export function getStateCoursesDir() {
  return path.join(getBuildDataDir(), 'state', 'courses');
}

export function getPrepackedStatePath() {
  return path.join(getBuildDataDir(), 'state', 'prepacked.json');
}

export function getEventsDir() {
  return path.join(getBuildDataDir(), 'events');
}

export function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

export function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 4));
  fs.renameSync(tmpPath, filePath);
}

export function readJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function hashString(value) {
  return sha256(value || '');
}

function generateChangeId(timestamp) {
  const timePart = timestamp.replace(/[-:.TZ]/g, '').slice(0, 14);
  const rand = crypto.randomBytes(3).toString('hex');
  return `chg_${timePart}_${rand}`;
}

function getMonthKey(timestamp) {
  return timestamp.slice(0, 7); // YYYY-MM
}

function updateStateIndexVersion(event) {
  const indexPath = getStateIndexPath();
  const index = readJson(indexPath, null);
  if (!index) return;

  index.contentVersion = (index.contentVersion || 0) + 1;
  index.lastChangeId = event.id;
  index.updatedAt = event.timestamp;
  writeJsonAtomic(indexPath, index);
}

/**
 * 记录一次管理后台内容变更事件到 build-data/events/YYYY-MM.jsonl。
 */
export function recordChange({
  action,
  course = null,
  path: targetPath = null,
  targetType = null,
  before = null,
  after = null,
  details = null,
  actor = 'admin',
  source = 'admin-panel',
}) {
  const timestamp = new Date().toISOString();
  const event = {
    schemaVersion: SCHEMA_VERSION,
    id: generateChangeId(timestamp),
    timestamp,
    actor,
    source,
    action,
    course: course || null,
    path: targetPath || null,
    targetType: targetType || null,
    before,
    after,
    details: details || null,
    contentVersion: null,
  };

  try {
    const eventsDir = getEventsDir();
    ensureDir(eventsDir);
    const filePath = path.join(eventsDir, `${getMonthKey(timestamp)}.jsonl`);
    const index = readJson(getStateIndexPath(), null);
    event.contentVersion = index ? (index.contentVersion || 0) + 1 : null;
    fs.appendFileSync(filePath, `${JSON.stringify(event)}\n`, 'utf8');
    updateStateIndexVersion(event);
  } catch (error) {
    console.error('[history] 记录变更历史失败:', error.message);
  }

  return event;
}

function readEventsFromFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf8');
  const events = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed));
    } catch {
      // 忽略损坏行
    }
  }
  return events;
}

/**
 * 读取历史事件，按时间倒序返回。
 */
export function listChanges({ course = null, action = null, limit = 50, offset = 0 } = {}) {
  const eventsDir = getEventsDir();
  if (!fs.existsSync(eventsDir)) return [];

  const files = fs.readdirSync(eventsDir)
    .filter(f => f.endsWith('.jsonl'))
    .sort()
    .reverse();

  const all = [];
  for (const file of files) {
    const events = readEventsFromFile(path.join(eventsDir, file));
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      if (course && event.course !== course) continue;
      if (action && event.action !== action) continue;
      all.push(event);
    }
  }

  const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 50, 500));
  const safeOffset = Math.max(0, parseInt(offset, 10) || 0);
  return all.slice(safeOffset, safeOffset + safeLimit);
}
