import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import { resolveSafe } from '../src/utils/path.js';
import { setupTestDir, cleanupTestDir } from './helpers/setup.js';

let testRoot;

describe('resolveSafe', () => {
  beforeEach(() => {
    testRoot = setupTestDir();
    fs.writeFileSync(path.join(testRoot, 'test.txt'), 'hello');
  });

  afterAll(() => {
    cleanupTestDir();
  });

  it('should resolve a valid subpath', () => {
    const result = resolveSafe(testRoot, 'test.txt');
    expect(result).toBe(path.join(testRoot, 'test.txt'));
  });

  it('should block path traversal with ..', () => {
    const result = resolveSafe(testRoot, '../etc/passwd');
    expect(result).toBeNull();
  });

  it('should block absolute path injection', () => {
    const result = resolveSafe(testRoot, '/etc/passwd');
    expect(result).toBeNull();
  });

  it('should handle nested valid paths', () => {
    fs.mkdirSync(path.join(testRoot, 'sub'));
    fs.writeFileSync(path.join(testRoot, 'sub', 'nested.txt'), 'hello');
    const result = resolveSafe(testRoot, 'sub/nested.txt');
    expect(result).toBe(path.join(testRoot, 'sub/nested.txt'));
  });

  it('should handle empty path', () => {
    const result = resolveSafe(testRoot, '');
    expect(result).toBe(testRoot);
  });
});
