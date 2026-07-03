import path from 'path'

/**
 * Checks that resolvedPath stays within one of the allowed base directories.
 * Prevents path traversal attacks (e.g. ../../etc/passwd).
 */
export function isPathSafe(resolvedPath: string, allowedBases: string[]): boolean {
  const normalised = path.normalize(resolvedPath)
  return allowedBases.some(
    (base) =>
      normalised.startsWith(path.normalize(base) + path.sep) ||
      normalised === path.normalize(base)
  )
}

/**
 * Validates a user-supplied path segment (e.g. from URL params or filenames).
 * Rejects anything containing '..' or absolute path characters.
 */
export function isSegmentSafe(segment: string): boolean {
  if (!segment || typeof segment !== 'string') return false
  if (segment.includes('..')) return false
  if (path.isAbsolute(segment)) return false
  if (segment.includes('\0')) return false
  return true
}
