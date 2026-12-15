import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { courseRoutes } from '../src/routes/courses.js';
import { fileRoutes } from '../src/routes/files.js';
import { historyRoutes } from '../src/routes/history.js';

let testDir;
let originalContentDir;
let originalBuildDataDir;
let originalPrepackedDir;

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: 'test-secret', resave: false, saveUninitialized: true }));
  app.use((req, res, next) => {
    req.session.authenticated = true;
    next();
  });
  app.use('/api/courses', courseRoutes);
  app.use('/api/courses', fileRoutes);
  app.use('/api/history', historyRoutes);
  return app;
}

function readAllEvents(buildDataDir) {
  const eventsDir = path.join(buildDataDir, 'events');
  if (!fs.existsSync(eventsDir)) return [];
  return fs.readdirSync(eventsDir)
    .filter(f => f.endsWith('.jsonl'))
    .sort()
    .flatMap(f => fs.readFileSync(path.join(eventsDir, f), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map(line => JSON.parse(line)));
}

describe('admin content history', () => {
  beforeAll(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coursesharing-history-'));
    fs.mkdirSync(path.join(testDir, 'content'), { recursive: true });
    originalContentDir = process.env.CONTENT_DIR;
    originalBuildDataDir = process.env.BUILD_DATA_DIR;
    originalPrepackedDir = process.env.PREPACKED_DIR;
    process.env.CONTENT_DIR = path.join(testDir, 'content');
    process.env.BUILD_DATA_DIR = path.join(testDir, 'build-data');
    process.env.PREPACKED_DIR = path.join(testDir, 'prepacked');
  });

  afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
    process.env.CONTENT_DIR = originalContentDir;
    if (originalBuildDataDir === undefined) delete process.env.BUILD_DATA_DIR;
    else process.env.BUILD_DATA_DIR = originalBuildDataDir;
    if (originalPrepackedDir === undefined) delete process.env.PREPACKED_DIR;
    else process.env.PREPACKED_DIR = originalPrepackedDir;
  });

  it('records history events for course and file mutations', async () => {
    const app = createApp();

    let res = await request(app)
      .post('/api/courses')
      .send({ name: 'history-course', title: 'History Course', code: 'HIS101', category: 'MR', grade: 1, comment: 'initial' });
    expect(res.status).toBe(201);

    res = await request(app)
      .put('/api/courses/history-course')
      .send({ title: 'History Course Updated', code: 'HIS102', category: 'ME', grade: 1 });
    expect(res.status).toBe(200);

    res = await request(app)
      .put('/api/courses/history-course/readme')
      .send({ content: 'updated comment' });
    expect(res.status).toBe(200);

    res = await request(app)
      .post('/api/courses/history-course/files/mkdir')
      .send({ path: 'notes' });
    expect(res.status).toBe(201);

    res = await request(app)
      .post('/api/courses/history-course/files/upload?path=notes')
      .attach('file', Buffer.from('hello history'), 'week1.txt');
    expect(res.status).toBe(201);

    res = await request(app)
      .put('/api/courses/history-course/files/rename')
      .send({ oldPath: 'notes/week1.txt', newPath: 'notes/week1-renamed.txt' });
    expect(res.status).toBe(200);

    res = await request(app)
      .delete('/api/courses/history-course/files?path=notes/week1-renamed.txt');
    expect(res.status).toBe(200);

    res = await request(app).delete('/api/courses/history-course');
    expect(res.status).toBe(200);

    const events = readAllEvents(path.join(testDir, 'build-data'));
    expect(events.map(e => e.action)).toEqual([
      'course_created',
      'course_updated',
      'course_readme_updated',
      'folder_created',
      'file_uploaded',
      'file_renamed',
      'file_deleted',
      'course_deleted'
    ]);
    expect(events.every(e => e.course === 'history-course')).toBe(true);
    expect(events[4].after.hash).toBeTypeOf('string');
    expect(events[4].after.size).toBe('hello history'.length);

    const historyRes = await request(app).get('/api/history?course=history-course&limit=3');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.ok).toBe(true);
    expect(historyRes.body.data).toHaveLength(3);
    expect(historyRes.body.data[0].action).toBe('course_deleted');
  });
});
