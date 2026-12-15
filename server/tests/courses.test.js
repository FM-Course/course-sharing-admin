import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import path from 'path';
import fs from 'fs';
import AdmZip from 'adm-zip';
import { courseRoutes } from '../src/routes/courses.js';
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
