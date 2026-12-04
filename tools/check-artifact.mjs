import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { inspectGameHtml } from './lib/html.mjs';
import { reportCliFailure } from './lib/files.mjs';
import { isMainModule, PROJECT_ROOT } from './lib/paths.mjs';

export async function checkArtifact(root = PROJECT_ROOT) {
  const [html, published, tokens, alias] = await Promise.all([
    readFile(resolve(root, 'index.html'), 'utf8'),
    readFile(resolve(root, 'dist/index.html'), 'utf8'),
    readFile(resolve(root, 'design-system.json'), 'utf8'),
    readFile(resolve(root, 'desigsystem.json'), 'utf8'),
  ]);
  assert.equal(html, published, 'Root and published HTML differ; run npm run build');
  assert.equal(tokens, alias, 'Design-token alias differs; run npm run tokens');
  return { status: 'passed', ...inspectGameHtml(html), package: 'single-html' };
}

if (isMainModule(import.meta.url)) {
  try {
    console.log(JSON.stringify(await checkArtifact(), null, 2));
  } catch (error) {
    reportCliFailure('Artifact check failed', error);
  }
}
