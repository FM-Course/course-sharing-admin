import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import { readReadme, writeReadme, createReadme } from '../src/services/readme.js';
import { setupTestDir, cleanupTestDir } from './helpers/setup.js';

let testDir;

describe('readme service', () => {
  beforeEach(() => {
    testDir = setupTestDir();
    const courseDir = path.join(testDir, 'TestCourse');
    fs.mkdirSync(courseDir, { recursive: true });
  });

  afterAll(() => cleanupTestDir());

  describe('createReadme', () => {
    it('should create a README.md with frontmatter', () => {
      const dir = path.join(testDir, 'TestCourse');
      createReadme(dir, {
        title: 'Test Course',
        code: 'TEST101',
        category: 'MR',
        rank: '1.2.1',
        comment: 'A test course',
      });
      const content = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
      expect(content).toContain('title: "Test Course"');
      expect(content).toContain('code: "TEST101"');
      expect(content).toContain('category: "MR"');
      expect(content).toContain('rank: 1.2.1');
      expect(content).toContain('A test course');
    });

    it('should create README.md with empty comment', () => {
      const dir = path.join(testDir, 'TestCourse');
      createReadme(dir, { title: 'X', code: 'X1', category: 'GE', rank: '3.1.0' });
      const content = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
      expect(content).toContain('# X');
    });
  });

  describe('readReadme', () => {
    it('should read frontmatter and body', () => {
      const dir = path.join(testDir, 'TestCourse');
      fs.writeFileSync(path.join(dir, 'README.md'), [
        '---',
        'title: "Test"',
        'code: "T1"',
        'category: "ME"',
        'rank: 2.0.0',
        '---',
        '',
        '# Test',
        '',
        'Some comment here.',
      ].join('\n'));

      const result = readReadme(dir);
      expect(result.data.title).toBe('Test');
      expect(result.data.code).toBe('T1');
      expect(result.data.category).toBe('ME');
      expect(result.data.rank).toBe('2.0.0');
      expect(result.content).toContain('Some comment here.');
    });

    it('should return empty defaults if README.md missing', () => {
      const result = readReadme(path.join(testDir, 'NoExist'));
      expect(result.data.title).toBe('');
      expect(result.data.code).toBe('');
      expect(result.data.category).toBe('Other');
      expect(result.data.rank).toBe('0');
      expect(result.content).toBe('');
    });
  });

  describe('writeReadme', () => {
    it('should update frontmatter while preserving body', () => {
      const dir = path.join(testDir, 'TestCourse');
      fs.writeFileSync(path.join(dir, 'README.md'), [
        '---',
        'title: "Old"',
        'code: "OLD"',
        'category: "FE"',
        'rank: 3.0.0',
        '---',
        '',
        'Old body.',
      ].join('\n'));

      writeReadme(dir, { title: 'New', code: 'NEW', category: 'MR', rank: '1.0.0' }, 'New body.');

      const result = readReadme(dir);
      expect(result.data.title).toBe('New');
      expect(result.data.code).toBe('NEW');
      expect(result.data.category).toBe('MR');
      expect(result.data.rank).toBe('1.0.0');
      expect(result.content).toBe('New body.');
    });
  });
});
