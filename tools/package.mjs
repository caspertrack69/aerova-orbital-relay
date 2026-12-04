import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import JSZip from 'jszip';
import { checkArtifact } from './check-artifact.mjs';
import { reportCliFailure, writeAtomic } from './lib/files.mjs';
import { isMainModule, PROJECT_ROOT } from './lib/paths.mjs';

export const ARCHIVE_ROOT = 'aerova-orbital';
const FIXED_DATE = new Date('1980-01-01T00:00:00.000Z');
const SOURCE_DIRECTORIES = new Set([
  'src',
  'tests',
  'tools',
  'docs',
  'licenses',
  'assets',
  'dist',
  '.github',
]);
const ROOT_FILES = new Set([
  'package.json',
  'package-lock.json',
  'README.md',
  'reference-analysis.md',
  'LICENSE',
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  'AGENTS.md',
  'design-system.json',
  'desigsystem.json',
  'kit-manifest.json',
  'asset-manifest.json',
  'qa-report.json',
  'index.html',
  'components.html',
  'eslint.config.js',
  'prettier.config.js',
  '.prettierignore',
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  '.nojekyll',
]);
const EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.html',
  '.json',
  '.md',
  '.txt',
  '.yml',
  '.yaml',
]);
const EXCLUDED_SEGMENTS = new Set([
  'node_modules',
  '.git',
  '.openai',
  '__pycache__',
  'coverage',
  'qa-captures',
  'captures',
  'screenshots',
  'references',
  'originals',
]);
const REQUIRED_FILES = Object.freeze([
  'index.html',
  'dist/index.html',
  'src/main.js',
  'src/shell.html',
  'package.json',
  'package-lock.json',
  'README.md',
  'qa-report.json',
  '.github/workflows/pages.yml',
  '.github/workflows/quality.yml',
  '.gitignore',
]);

/** A release is an explicit source tree, never a recursive copy of the workspace. */
export function isDeliverablePath(path) {
  if (path.includes('\\') || path.includes('\0')) {
    return false;
  }
  const segments = path.split('/');
  if (segments.some((segment) => EXCLUDED_SEGMENTS.has(segment) || segment.startsWith('.env'))) {
    return false;
  }
  if (segments.some((segment) => segment === '..' || segment === '')) {
    return false;
  }
  if (segments.length === 1) {
    return ROOT_FILES.has(path);
  }
  if (!SOURCE_DIRECTORIES.has(segments[0])) {
    return false;
  }
  if (segments.slice(1).some((segment) => segment.startsWith('.') && segment !== '.nojekyll')) {
    return false;
  }
  return segments.at(-1) === '.nojekyll' || EXTENSIONS.has(extname(path));
}

export async function collectSourceFiles(root) {
  const files = [];
  async function visit(directory, relativeDirectory = '') {
    const entries = (await readdir(directory, { withFileTypes: true })).sort((left, right) =>
      left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
    );
    for (const entry of entries) {
      const path = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name;
      if (EXCLUDED_SEGMENTS.has(entry.name) || entry.name.startsWith('.env')) {
        continue;
      }
      if (entry.isSymbolicLink()) {
        if (isDeliverablePath(path)) {
          throw new Error(`Release files must not be symlinks: ${path}`);
        }
        continue;
      }
      if (entry.isDirectory()) {
        if (relativeDirectory && entry.name.startsWith('.')) {
          continue;
        }
        if (relativeDirectory || SOURCE_DIRECTORIES.has(entry.name)) {
          await visit(resolve(directory, entry.name), path);
        }
      } else if (entry.isFile() && isDeliverablePath(path)) {
        files.push({ path, data: await readFile(resolve(directory, entry.name)) });
      }
    }
  }
  await visit(root);
  return files;
}

export async function createArchive(files) {
  const zip = new JSZip();
  const seen = new Set();
  for (const { path, data } of [...files].sort((left, right) =>
    left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
  )) {
    assert(isDeliverablePath(path), `Unapproved release member: ${path}`);
    assert(!seen.has(path), `Duplicate release member: ${path}`);
    seen.add(path);
    zip.file(`${ARCHIVE_ROOT}/${path}`, data, {
      date: FIXED_DATE,
      createFolders: false,
      unixPermissions: 0o100644,
    });
  }
  const bytes = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  // Read back every entry and validate its CRC before exposing the archive.
  const restored = await JSZip.loadAsync(bytes, { checkCRC32: true });
  assert.equal(Object.keys(restored.files).length, files.length, 'Archive member count changed');
  for (const { path, data } of files) {
    const recovered = await restored.file(`${ARCHIVE_ROOT}/${path}`).async('nodebuffer');
    assert(Buffer.from(data).equals(recovered), `Archive member differs: ${path}`);
  }
  return bytes;
}

export async function packageProject({ root = PROJECT_ROOT, output } = {}) {
  const artifact = await checkArtifact(root);
  const destination = resolve(
    output || resolve(dirname(root.replace(/[\\/]$/, '')), 'aerova-orbital-professional.zip'),
  );
  assert.equal(extname(destination).toLowerCase(), '.zip', 'Release output must end in .zip');
  const files = await collectSourceFiles(root);
  const paths = new Set(files.map(({ path }) => path));
  for (const required of REQUIRED_FILES) {
    assert(paths.has(required), `Missing release file: ${required}`);
  }
  const data = await createArchive(files);
  await writeAtomic(destination, data);
  return {
    output: destination,
    files: files.length,
    bytes: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
    htmlSha256: artifact.sha256,
    crc: 'passed',
  };
}

if (isMainModule(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--output')) {
      throw new Error('Usage: node tools/package.mjs [--output path/to/release.zip]');
    }
    console.log(
      JSON.stringify(
        await packageProject({ output: args.length ? resolve(args[1]) : undefined }),
        null,
        2,
      ),
    );
  } catch (error) {
    reportCliFailure('Packaging failed', error);
  }
}
