import path from 'path';

export function resolveSafe(base, subpath) {
  const resolved = path.resolve(base, subpath);
  const baseWithSep = base.endsWith(path.sep) ? base : base + path.sep;
  if (!resolved.startsWith(baseWithSep) && resolved !== base) {
    return null;
  }
  return resolved;
}
