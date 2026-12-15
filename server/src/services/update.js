import { exec } from 'child_process';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../..');
const MANIFEST_PATH = path.join(PROJECT_ROOT, 'build-data', 'state', 'index.json');
const PAGES_HASH_PATH = path.join(__dirname, '..', '.pages-hash');
const DOCS_DIR = path.join(PROJECT_ROOT, 'frontend/docs');
const PAGE_FILES = ['index.md', 'guide/index.md', 'contribute/index.md', 'thanks/index.md'];

const log = (...args) => console.log('[update]', ...args);

let updateState = {
  running: false,
  lastResult: null,
  lastTime: null,
  currentStep: null,
};

function computeContentMetaFingerprint(contentDir) {
  const entries = [];
  const walk = (dirPath, relativePath = '') => {
    if (!fs.existsSync(dirPath)) return;
    const items = fs.readdirSync(dirPath, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      const fullPath = path.join(dirPath, item.name);
      const relPath = relativePath ? `${relativePath}/${item.name}` : item.name;
      if (item.isDirectory()) {
        entries.push(`d:${relPath}`);
        walk(fullPath, relPath);
      } else if (item.isFile()) {
        const stat = fs.statSync(fullPath);
        entries.push(`f:${relPath}:${stat.size}:${stat.mtimeMs}`);
      }
    }
  };
  walk(contentDir);
  return crypto.createHash('sha256').update(entries.join('|')).digest('hex');
}

export function hasContentChanged() {
  const index = readJsonFile(MANIFEST_PATH, null);
  const storedFingerprint = index?.contentFingerprint;
  if (!storedFingerprint) return true;
  const currentFingerprint = computeContentMetaFingerprint(config.contentDir);
  return storedFingerprint !== currentFingerprint;
}

export function hasPagesChanged() {
  const stored = getStoredPagesHash();
  if (!stored) return true;
  return getPagesHash() !== stored;
}

export function hasAnyChanges() {
  return hasContentChanged() || hasPagesChanged();
}

function readJsonFile(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function getManifestHash() {
  if (!fs.existsSync(MANIFEST_PATH)) return null;
  return crypto.createHash('md5').update(fs.readFileSync(MANIFEST_PATH)).digest('hex');
}

function getPagesHash() {
  const hash = crypto.createHash('md5');
  for (const file of PAGE_FILES) {
    const filePath = path.join(DOCS_DIR, file);
    if (fs.existsSync(filePath)) {
      hash.update(fs.readFileSync(filePath));
    }
  }
  return hash.digest('hex');
}

function getStoredPagesHash() {
  if (!fs.existsSync(PAGES_HASH_PATH)) return null;
  return fs.readFileSync(PAGES_HASH_PATH, 'utf8').trim();
}

function storePagesHash(hash) {
  fs.writeFileSync(PAGES_HASH_PATH, hash, 'utf8');
}

function execAsync(cmd, cwd) {
  return new Promise((resolve, reject) => {
    log(`执行: "${cmd}" cwd=${cwd}`);
    const childEnv = {
      ...process.env,
      BUILD_DATA_DIR: config.buildDataDir,
      CONTENT_DIR: config.contentDir,
      PREPACKED_DIR: config.prepackedDir
    };
    const child = exec(cmd, { cwd, env: childEnv, timeout: 5 * 60 * 1000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (stdout) log(`stdout: ${stdout.slice(-500)}`);
      if (stderr) log(`stderr: ${stderr.slice(-500)}`);
      if (err) {
        log(`失败: ${err.message}`);
        return reject(new Error(stderr || err.message));
      }
      log(`完成: "${cmd}"`);
      resolve(stdout);
    });
  });
}

export function getUpdateStatus() {
  return { ...updateState };
}

export async function runUpdate({ force = false } = {}) {
  if (updateState.running) {
    return { running: true };
  }

  if (!fs.existsSync(config.stateDir) || !fs.existsSync(config.stateCoursesDir)) {
    updateState.lastResult = {
      changed: false,
      error: `构建状态目录不存在，请先执行 content:scan 或部署内容: ${config.stateCoursesDir}`,
      step: 'preflight'
    };
    updateState.lastTime = new Date().toISOString();
    return updateState.lastResult;
  }

  updateState.running = true;
  updateState.lastResult = null;
  updateState.currentStep = '开始';

  try {
    const oldManifestHash = getManifestHash();
    const pagesHash = getPagesHash();
    const storedPagesHash = getStoredPagesHash();
    const pagesChanged = pagesHash !== storedPagesHash;
    const contentChanged = hasContentChanged();
    log(`pagesChanged=${pagesChanged} contentChanged=${contentChanged} force=${force} oldManifestHash=${!!oldManifestHash}`);

    // 快速路径：内容与页面均无变化时直接跳过完整扫描/构建
    if (!force && !contentChanged && !pagesChanged) {
      updateState.running = false;
      updateState.currentStep = null;
      updateState.lastResult = { changed: false, message: '内容与页面均未变化，跳过更新' };
      updateState.lastTime = new Date().toISOString();
      return updateState.lastResult;
    }

    // Step 1: content:scan
    updateState.currentStep = 'content:scan';
    log('Step 1/3: content:scan');
    await execAsync('npm run content:scan', PROJECT_ROOT);

    const newManifestHash = getManifestHash();
    const manifestChanged = oldManifestHash !== newManifestHash;
    log(`manifestChanged=${manifestChanged}`);

    if (!force && oldManifestHash && !manifestChanged && !pagesChanged) {
      updateState.running = false;
      updateState.currentStep = null;
      updateState.lastResult = { changed: false, message: '清单文件和页面均无变化，已跳过预打包和构建' };
      updateState.lastTime = new Date().toISOString();
      return updateState.lastResult;
    }

    // Step 2: content:prepackage
    updateState.currentStep = 'content:prepackage';
    log('Step 2/3: content:prepackage');
    await execAsync('npm run content:prepackage', PROJECT_ROOT);

    // Step 3: deploy (frontend build)
    updateState.currentStep = 'npm run deploy';
    log('Step 3/3: npm run deploy (frontend)');
    await execAsync('npm run deploy', path.join(PROJECT_ROOT, 'frontend'));

    storePagesHash(pagesHash);

    updateState.running = false;
    updateState.currentStep = null;
    updateState.lastResult = { changed: true, message: '站点更新完成' };
    updateState.lastTime = new Date().toISOString();
    log('更新成功完成');
    return updateState.lastResult;
  } catch (err) {
    log(`更新失败于步骤: ${updateState.currentStep}, 错误: ${err.message}`);
    updateState.running = false;
    updateState.lastResult = { changed: false, error: err.message, step: updateState.currentStep };
    updateState.lastTime = new Date().toISOString();
    updateState.currentStep = null;
    return updateState.lastResult;
  }
}
