import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Replace one output after writing it completely; never expose a truncated file. */
export async function writeAtomic(path, contents) {
  const temporary = `${path}.${process.pid}.tmp`;
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(temporary, contents);
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export function reportCliFailure(operation, error) {
  console.error(`${operation}: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
