import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';

export const REQUIRED_GAME_IDS = Object.freeze([
  'space-canvas',
  'menu',
  'hud',
  'results',
  'pause-dialog',
  'settings-dialog',
  'controls-dialog',
  'about-dialog',
]);

/** Literal insertion avoids String.replace's special replacement tokens. */
export function replaceToken(source, token, contents) {
  assert(source.includes(token), `Missing build token: ${token}`);
  return source.replaceAll(token, () => contents);
}

export function escapeInlineScript(source) {
  return source.replace(/<\/script/gi, '<\\/script');
}

export function escapeInlineStyle(source) {
  return source.replace(/<\/style/gi, '<\\/style');
}

function* nodes(parent) {
  yield parent;
  for (const child of parent.childNodes || []) {
    yield* nodes(child);
  }
  if (parent.content) {
    yield* nodes(parent.content);
  }
}

function textOf(node) {
  return (node.childNodes || []).map((child) => child.value || '').join('');
}

function isEmbedded(value) {
  return value.startsWith('data:') || value.startsWith('#');
}

/** Inspect HTML nodes, not text inside JavaScript. This does not replace browser QA. */
export function inspectGameHtml(html, { maximumBytes = 5 * 1024 * 1024 } = {}) {
  const bytes = Buffer.byteLength(html);
  assert(bytes > 0 && bytes <= maximumBytes, 'HTML exceeds the 5 MiB artifact budget');
  assert(!/\{\{(?:CSS|SCRIPT|LICENSES|icon:)/.test(html), 'Unresolved build token');
  const parseErrors = [];
  const document = parse(html, { onParseError: (error) => parseErrors.push(error.code) });
  assert.equal(parseErrors.length, 0, `Invalid HTML: ${[...new Set(parseErrors)].join(', ')}`);
  const ids = new Set();
  let scripts = 0;
  let styles = 0;
  let icons = 0;

  for (const node of nodes(document)) {
    if (!node.tagName) {
      continue;
    }
    const attributes = new Map(node.attrs.map(({ name, value }) => [name, value]));
    const id = attributes.get('id');
    if (id) {
      assert(!ids.has(id), `Duplicate HTML id: ${id}`);
      ids.add(id);
    }
    if (attributes.get('data-icon')?.startsWith('heroicons:')) {
      icons += 1;
    }
    for (const [name] of attributes) {
      assert(!/^on[a-z]+$/.test(name), `Inline event handler: ${node.tagName}[${name}]`);
    }
    if (node.tagName === 'script') {
      scripts += 1;
      assert(!attributes.has('src'), 'The game script must be inline');
      assert(attributes.get('type') !== 'module', 'The published script must be a classic bundle');
    }
    if (node.tagName === 'style') {
      styles += 1;
      const css = textOf(node);
      assert(!/@import\b/i.test(css), 'Uncompiled stylesheet import');
      for (const match of css.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/gi)) {
        assert(isEmbedded(match[1]), `Non-embedded CSS resource: ${match[1]}`);
      }
    }
    if (node.tagName === 'link') {
      const rel = attributes.get('rel') || '';
      assert(!/\bstylesheet\b/i.test(rel), 'The game stylesheet must be inline');
      if (/\b(?:icon|preload|prefetch|modulepreload)\b/i.test(rel)) {
        assert(isEmbedded(attributes.get('href') || ''), 'Non-embedded link resource');
      }
    }
    for (const attribute of ['src', 'poster', 'srcset', 'data']) {
      if (!attributes.has(attribute)) {
        continue;
      }
      if (attribute === 'data' && node.tagName !== 'object') {
        continue;
      }
      assert(attribute !== 'srcset', 'Unexpected srcset in the single-file game');
      assert(isEmbedded(attributes.get(attribute)), `Non-embedded ${node.tagName}[${attribute}]`);
    }
  }

  for (const id of REQUIRED_GAME_IDS) {
    assert(ids.has(id), `Missing required element: ${id}`);
  }
  assert.equal(scripts, 1, 'Expected one bundled game script');
  assert.equal(styles, 1, 'Expected one compiled game stylesheet');
  assert(icons > 0, 'Official UI icons are missing');
  for (const notice of ['Tailwind Labs', 'three.js authors']) {
    assert(html.includes(notice), `Missing dependency notice: ${notice}`);
  }
  return {
    bytes,
    sha256: createHash('sha256').update(html).digest('hex'),
    idCount: ids.size,
    icons,
  };
}
