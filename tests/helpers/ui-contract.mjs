import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { parse } from 'parse5';
import { format } from 'prettier';
import prettierConfig from '../../prettier.config.js';

export function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

/** Ignore indentation; preserve element order, classes, attributes and all copy. */
export function canonicalShell(html) {
  function visit(node) {
    if (node.nodeName === '#comment') {
      return null;
    }
    if (node.nodeName === '#text') {
      const text = node.value.replace(/\s+/g, ' ').trim();
      return text ? { text } : null;
    }
    return {
      name: node.nodeName,
      attributes: (node.attrs ?? [])
        .map(({ name, value }) => [name, value.replace(/\s+/g, ' ').trim()])
        .sort(([a], [b]) => a.localeCompare(b)),
      children: (node.childNodes ?? []).map(visit).filter(Boolean),
    };
  }
  // Parse fallback markup as elements; with scripting enabled, noscript content
  // is raw text and harmless formatter whitespace becomes a false UI change.
  return JSON.stringify(visit(parse(html, { scriptingEnabled: false })));
}

export async function canonicalStyles(css) {
  const formatted = await format(css, { ...prettierConfig, parser: 'css' });
  // A file boundary may remove a blank separator, never a rule or its order.
  return formatted.replace(/\n{2,}/g, '\n');
}

/** Flatten only the local UI entry imports, maintaining cascade order. */
export async function readUiStyles(file) {
  const source = await readFile(file, 'utf8');
  const imports = [...source.matchAll(/@import\s+["']([^"']+)["'];/g)];
  if (!imports.length) {
    return source;
  }
  let result = '';
  for (const match of imports) {
    result += await readUiStyles(resolve(dirname(file), match[1]));
  }
  return result;
}
