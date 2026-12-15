import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import path from 'path';
import fs from 'fs';
import AdmZip from 'adm-zip';
import { courseRoutes } from '../src/routes/courses.js';
import { fileRoutes } from '../src/routes/files.js';
import { setupTestDir, cleanupTestDir } from './helpers/setup.js';

let testDir;
let originalContentDir;
let originalBuildDataDir;

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(session({
    secret: 'test-secret',
    resave: false,
    saveUninitialized: true,
  }));
  app.use((req, res, next) => {
    req.session.authenticated = true;
    next();
  });
  app.use('/api/courses', courseRoutes);
  app.use('/api/courses', fileRoutes);
  return app;
}

describe('POST /api/courses with ZIP', () => {
  beforeAll(() => {
    testDir = setupTestDir();
    originalContentDir = process.env.CONTENT_DIR;
    originalBuildDataDir = process.env.BUILD_DATA_DIR;
    process.env.BUILD_DATA_DIR = path.join(testDir, 'build-data');
    process.env.CONTENT_DIR = testDir;
  });

  afterAll(() => {
    cleanupTestDir();
    process.env.CONTENT_DIR = originalContentDir;
    if (originalBuildDataDir === undefined) delete process.env.BUILD_DATA_DIR;
    else process.env.BUILD_DATA_DIR = originalBuildDataDir;
  });

  it('should create course and extract ZIP files', async () => {
    const zip = new AdmZip();
    zip.addFile('slides/week1.pdf', Buffer.from('slide content'));
    zip.addFile('assignments/hw1.pdf', Buffer.from('hw content'));
    const zipBuffer = zip.toBuffer();

    const app = createApp();
    const res = await request(app)
      .post('/api/courses')
      .field('name', 'zip-course')
      .field('title', 'ZIP Course')
      .field('code', 'ZIP200')
      .field('category', 'MR')
      .field('rank', '1.0.0')
      .field('comment', 'test')
      .attach('zipfile', Buffer.from(zipBuffer), 'materials.zip');

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.extracted).toBe(2);
    expect(res.body.warnings).toEqual([]);

    const courseDir = path.join(testDir, 'zip-course');
    expect(fs.existsSync(path.join(courseDir, 'slides', 'week1.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(courseDir, 'assignments', 'hw1.pdf'))).toBe(true);
  });

  it('should reject ZIP with a single top-level folder and not create course', async () => {
    const zip = new AdmZip();
    zip.addFile('Advanced Numerical Method/Slides-25fall/week1.pdf', Buffer.from('slide'));
    zip.addFile('Advanced Numerical Method/Assignments-25fall/hw1.pdf', Buffer.from('hw'));

    const app = createApp();
    const res = await request(app)
      .post('/api/courses')
      .field('name', 'Advanced-Numerical-Method')
      .field('title', 'Advanced Numerical Method')
      .field('code', 'ANM100')
      .field('category', 'ME')
      .field('grade', '3')
      .field('comment', '')
      .attach('zipfile', zip.toBuffer(), 'materials.zip');

    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
    expect(res.body.error).toContain('单个顶层文件夹');
    expect(fs.existsSync(path.join(testDir, 'Advanced-Numerical-Method'))).toBe(false);
  });

  it('should return full nested paths in file tree and delete nested folder', async () => {
    const nestedDir = path.join(testDir, 'nested-path-course', 'Homework', 'Homework 1', '.vscode');
    fs.mkdirSync(nestedDir, { recursive: true });
    fs.writeFileSync(path.join(nestedDir, 'settings.json'), '{}');

    const app = createApp();
    let res = await request(app).get('/api/courses/nested-path-course');
    expect(res.status).toBe(200);

    const findNode = (nodes, name) => {
      for (const node of nodes) {
        if (node.name === name) return node;
        if (node.children) {
          const found = findNode(node.children, name);
          if (found) return found;
        }
      }
      return null;
    };
    const vscodeNode = findNode(res.body.data.fileTree, '.vscode');
    expect(vscodeNode).toBeTruthy();
    expect(vscodeNode.path).toBe('Homework/Homework 1/.vscode');

    res = await request(app)
      .delete('/api/courses/nested-path-course/files')
      .query({ path: vscodeNode.path });
    expect(res.status).toBe(200);
    expect(fs.existsSync(nestedDir)).toBe(false);
  });

  it('should reject course names containing path separators or traversal', async () => {
    const app = createApp();
    for (const name of ['../escape', 'bad/name', 'bad\\name', '..']) {
      const res = await request(app)
        .post('/api/courses')
        .send({ name, title: 'Bad Name', code: 'BAD1', category: 'Other' });
      expect(res.status).toBe(422);
      expect(res.body.ok).toBe(false);
      expect(res.body.error).toContain('非法字符');
    }
  });

  it('should create course without ZIP file', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/courses')
      .send({
        name: 'no-zip-course',
        title: 'No ZIP',
        code: 'NOZIP',
        category: 'GE',
        rank: '0',
        comment: '',
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.extracted).toBeUndefined();
  });

  it('should reject non-ZIP files', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/courses')
      .field('name', 'bad-file')
      .field('title', 'Bad')
      .field('code', 'BAD')
      .field('category', 'Other')
      .field('rank', '0')
      .attach('zipfile', Buffer.from('not a zip'), 'file.txt');

    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
  });
});
