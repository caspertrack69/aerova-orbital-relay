import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { canonicalShell, canonicalStyles, digest, readUiStyles } from './helpers/ui-contract.mjs';

const root = new URL('../', import.meta.url);
const baseline = JSON.parse(
  await readFile(new URL('fixtures/ui-v1.json', import.meta.url), 'utf8'),
);

test('approved UI markup, content, classes and attributes survive source refactoring', async () => {
  const shell = await readFile(new URL('src/shell.html', root), 'utf8');
  assert.equal(digest(canonicalShell(shell)), baseline.shellSha256);
});

test('all approved CSS rules retain their values and cascade order after splitting and formatting', async () => {
  const css = await readUiStyles(fileURLToPath(new URL('src/ui.css', root)));
  assert.equal(digest(await canonicalStyles(css)), baseline.stylesSha256);
});

test('approved design tokens retain their semantic values', async () => {
  const tokens = JSON.parse(await readFile(new URL('design-system.json', root), 'utf8'));
  assert.equal(digest(JSON.stringify(tokens)), baseline.designSystemSha256);
});
