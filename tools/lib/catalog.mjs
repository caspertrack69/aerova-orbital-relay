import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { escapeInlineScript, replaceToken } from './html.mjs';

/** The companion catalog reuses the same compiled CSS and official icon markup. */
export async function buildCatalog({ root, css, icons }) {
  const [template, client, catalogCss] = await Promise.all([
    readFile(resolve(root, 'tools/templates/components.html'), 'utf8'),
    readFile(resolve(root, 'tools/templates/components.js'), 'utf8'),
    readFile(resolve(root, 'tools/templates/components.css'), 'utf8'),
  ]);
  const samples = [...icons.entries()]
    .slice(0, 8)
    .map(
      ([name, svg]) =>
        `<span style="display:inline-flex;gap:8px;align-items:center">${svg}<span>${name}</span></span>`,
    )
    .join('');
  let result = replaceToken(template, '{{CSS}}', css);
  result = replaceToken(result, '{{CATALOG_CSS}}', catalogCss);
  result = replaceToken(result, '{{ICON_SAMPLES}}', samples);
  return replaceToken(result, '{{SCRIPT}}', escapeInlineScript(client));
}
