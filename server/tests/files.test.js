import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import AdmZip from 'adm-zip';
import { extractZip, validateZipStructure } from '../src/services/file.js';
import { setupTestDir, cleanupTestDir } from './helpers/setup.js';
import { createCourse } from '../src/services/course.js';

let testDir;
let originalContentDir;
let originalBuildDataDir;

describe('extractZip', () => {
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

  it('should extract files from a valid ZIP', () => {
    createCourse({ name: 'zip-test', title: 'ZIP Test', code: 'ZIP101', category: 'MR', rank: '1.0.0' });

    const zip = new AdmZip();
    zip.addFile('lecture1.pdf', Buffer.from('fake pdf content'));
    zip.addFile('notes/chapter1.md', Buffer.from('# Chapter 1'));
    zip.addFile('notes/chapter2.md', Buffer.from('# Chapter 2'));
    const zipBuffer = zip.toBuffer();

    const result = extractZip('zip-test', zipBuffer);
    expect(result.success).toBe(true);
    expect(result.extracted).toBe(3);
    expect(result.warnings).toEqual([]);

    const courseDir = path.join(testDir, 'zip-test');
    expect(fs.existsSync(path.join(courseDir, 'lecture1.pdf'))).toBe(true);
    expect(fs.readFileSync(path.join(courseDir, 'lecture1.pdf'), 'utf8')).toBe('fake pdf content');
    expect(fs.existsSync(path.join(courseDir, 'notes', 'chapter1.md'))).toBe(true);
    expect(fs.existsSync(path.join(courseDir, 'notes', 'chapter2.md'))).toBe(true);
  });

  it('should skip README.md in ZIP', () => {
    createCourse({ name: 'zip-readme', title: 'ZIP Readme', code: 'ZIP102', category: 'ME', rank: '2.0.0' });

    const zip = new AdmZip();
    zip.addFile('README.md', Buffer.from('should be skipped'));
    zip.addFile('real-file.txt', Buffer.from('real'));
    const result = extractZip('zip-readme', zip.toBuffer());

    expect(result.extracted).toBe(1);
    const courseDir = path.join(testDir, 'zip-readme');
    expect(fs.existsSync(path.join(courseDir, 'real-file.txt'))).toBe(true);
    const readme = fs.readFileSync(path.join(courseDir, 'README.md'), 'utf8');
    expect(readme).toContain('title: "ZIP Readme"');
  });

  it('should skip macOS system files', () => {
    createCourse({ name: 'zip-mac', title: 'ZIP Mac', code: 'ZIP103', category: 'FE', rank: '3.0.0' });

    const zip = new AdmZip();
    zip.addFile('__MACOSX/._lecture.pdf', Buffer.from('x'));
    zip.addFile('.DS_Store', Buffer.from('x'));
    zip.addFile('good-file.txt', Buffer.from('good'));
    const result = extractZip('zip-mac', zip.toBuffer());

    expect(result.extracted).toBe(1);
    const courseDir = path.join(testDir, 'zip-mac');
    expect(fs.existsSync(path.join(courseDir, 'good-file.txt'))).toBe(true);
    expect(fs.existsSync(path.join(courseDir, '__MACOSX'))).toBe(false);
    expect(fs.existsSync(path.join(courseDir, '.DS_Store'))).toBe(false);
  });

  it('should handle adm-zip normalized paths safely', () => {
    createCourse({ name: 'zip-safe', title: 'ZIP Safe', code: 'ZIP104', category: 'GE', rank: '4.0.0' });

    const zip = new AdmZip();
    // adm-zip auto-normalizes ../ to safe paths
    zip.addFile('../escape.txt', Buffer.from('normalized to escape.txt'));
    zip.addFile('foo/../../escape2.txt', Buffer.from('normalized to escape2.txt'));
    zip.addFile('safe.txt', Buffer.from('safe'));
    const result = extractZip('zip-safe', zip.toBuffer());

    // adm-zip normalizes paths, resolveSafe still validates them
    expect(result.success).toBe(true);
    expect(result.extracted).toBe(3);

    const courseDir = path.join(testDir, 'zip-safe');
    // All files should be at root level (adm-zip strips ../)
    expect(fs.existsSync(path.join(courseDir, 'escape.txt'))).toBe(true);
    expect(fs.existsSync(path.join(courseDir, 'escape2.txt'))).toBe(true);
    expect(fs.existsSync(path.join(courseDir, 'safe.txt'))).toBe(true);
  });

  it('should reject ZIP whose files are all inside one top-level folder', () => {
    const zip = new AdmZip();
    zip.addFile('Advanced Numerical Method/Slides-25fall/week1.pdf', Buffer.from('slide'));
    zip.addFile('Advanced Numerical Method/Notes-25fall/note.pdf', Buffer.from('note'));
    // README.md and macOS metadata should be ignored when determining structure
    zip.addFile('README.md', Buffer.from('readme'));
    zip.addFile('__MACOSX/._week1.pdf', Buffer.from('meta'));

    const validation = validateZipStructure(zip.toBuffer());
    expect(validation.error).toContain('单个顶层文件夹');
    expect(validation.status).toBe(422);

    createCourse({ name: 'zip-single-folder', title: 'ZIP Single Folder', code: 'ZIP105', category: 'ME', rank: '2.0.0' });
    const result = extractZip('zip-single-folder', zip.toBuffer());
    expect(result.error).toContain('单个顶层文件夹');
    const courseDir = path.join(testDir, 'zip-single-folder');
    expect(fs.existsSync(path.join(courseDir, 'Advanced Numerical Method'))).toBe(false);
  });

  it('should accept ZIP with multiple top-level content folders', () => {
    const zip = new AdmZip();
    zip.addFile('Slides-25fall/week1.pdf', Buffer.from('slide'));
    zip.addFile('Assignments-25fall/hw1.pdf', Buffer.from('hw'));
    expect(validateZipStructure(zip.toBuffer()).success).toBe(true);
  });

  it('should return error for non-existent course', () => {
    const result = extractZip('does-not-exist', Buffer.from('fake zip'));
    expect(result.error).toBe('课程不存在');
    expect(result.status).toBe(404);
  });
});
