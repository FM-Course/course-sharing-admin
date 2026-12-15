import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import AdmZip from 'adm-zip';
import { prepackageAfterFileChange } from '../src/services/prepackage.js';

let testDir;
let originalContentDir;
let originalPrepackedDir;
let originalBuildDataDir;

function listZipEntries(zipPath) {
  return new AdmZip(zipPath).getEntries().map(e => e.entryName).sort();
}

describe('admin prepackage incremental skip', () => {
  beforeAll(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coursesharing-prepackage-'));
    originalContentDir = process.env.CONTENT_DIR;
    originalPrepackedDir = process.env.PREPACKED_DIR;
    originalBuildDataDir = process.env.BUILD_DATA_DIR;
    process.env.CONTENT_DIR = path.join(testDir, 'content');
    process.env.PREPACKED_DIR = path.join(testDir, 'prepacked');
    process.env.BUILD_DATA_DIR = path.join(testDir, 'build-data');
  });

  afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
    process.env.CONTENT_DIR = originalContentDir;
    process.env.PREPACKED_DIR = originalPrepackedDir;
    process.env.BUILD_DATA_DIR = originalBuildDataDir;
  });

  it('skips unchanged course/subfolders and rebuilds only changed ones', () => {
    const courseDir = path.join(process.env.CONTENT_DIR, 'test-course');
    fs.mkdirSync(path.join(courseDir, 'Slides-25fall'), { recursive: true });
    fs.mkdirSync(path.join(courseDir, 'Notes-25fall'), { recursive: true });
    fs.writeFileSync(path.join(courseDir, 'Slides-25fall', 'a.pdf'), 'slide a');
    fs.writeFileSync(path.join(courseDir, 'Notes-25fall', 'n.pdf'), 'note n');

    prepackageAfterFileChange('test-course');
    const courseZip = path.join(process.env.PREPACKED_DIR, 'test-course.zip');
    const slidesZip = path.join(process.env.PREPACKED_DIR, 'test-course', 'Slides-25fall.zip');
    const notesZip = path.join(process.env.PREPACKED_DIR, 'test-course', 'Notes-25fall.zip');
    expect(fs.existsSync(courseZip)).toBe(true);
    expect(fs.existsSync(slidesZip)).toBe(true);
    expect(fs.existsSync(notesZip)).toBe(true);

    const beforeMtimes = {
      course: fs.statSync(courseZip).mtimeMs,
      slides: fs.statSync(slidesZip).mtimeMs,
      notes: fs.statSync(notesZip).mtimeMs
    };

    // 无变化：所有 ZIP 都应跳过
    prepackageAfterFileChange('test-course');
    expect(fs.statSync(courseZip).mtimeMs).toBe(beforeMtimes.course);
    expect(fs.statSync(slidesZip).mtimeMs).toBe(beforeMtimes.slides);
    expect(fs.statSync(notesZip).mtimeMs).toBe(beforeMtimes.notes);

    // 仅修改 Slides：课程级和 Slides 重建，Notes 跳过
    fs.writeFileSync(path.join(courseDir, 'Slides-25fall', 'a.pdf'), 'slide a updated');
    prepackageAfterFileChange('test-course');
    expect(fs.statSync(slidesZip).mtimeMs).not.toBe(beforeMtimes.slides);
    expect(fs.statSync(courseZip).mtimeMs).not.toBe(beforeMtimes.course);
    expect(fs.statSync(notesZip).mtimeMs).toBe(beforeMtimes.notes);

    // 删除文件后重建 ZIP 不应保留旧条目
    fs.writeFileSync(path.join(courseDir, 'Slides-25fall', 'b.pdf'), 'slide b');
    prepackageAfterFileChange('test-course');
    expect(listZipEntries(slidesZip)).toContain('Slides-25fall/b.pdf');
    fs.unlinkSync(path.join(courseDir, 'Slides-25fall', 'b.pdf'));
    prepackageAfterFileChange('test-course');
    expect(listZipEntries(slidesZip)).not.toContain('Slides-25fall/b.pdf');

    // 删除整个子文件夹后应清理对应 ZIP
    fs.rmSync(path.join(courseDir, 'Notes-25fall'), { recursive: true });
    prepackageAfterFileChange('test-course');
    expect(fs.existsSync(notesZip)).toBe(false);
  });
});
