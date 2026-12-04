import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Tool entry points work regardless of the caller's current directory. */
export const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export function projectPath(...segments) {
  return resolve(PROJECT_ROOT, ...segments);
}

export function isWithinDirectory(directory, candidate) {
  const path = relative(resolve(directory), resolve(candidate));
  return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}

export function isMainModule(url) {
  return Boolean(process.argv[1]) && fileURLToPath(url) === resolve(process.argv[1]);
}
