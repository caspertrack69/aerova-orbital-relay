#!/usr/bin/env node
'use strict';
// Generated-kit token compiler, adapted to resolve paths from this file.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const input = path.join(root, 'design-system.json');
const data = JSON.parse(fs.readFileSync(input, 'utf8'));
const declarations = [],
  aliases = [],
  seen = new Set(),
  themeSeen = new Set();
const ident = /^--[a-z][a-z0-9-]*$/;
if (!data.tokens || typeof data.tokens !== 'object' || Array.isArray(data.tokens)) {
  throw new Error('design-system.json requires a tokens object');
}
for (const group of Object.keys(data.tokens).sort()) {
  const values = data.tokens[group];
  if (!values || typeof values !== 'object' || Array.isArray(values)) {
    throw new Error('Invalid token group: ' + group);
  }
  for (const key of Object.keys(values).sort()) {
    const token = values[key];
    if (!token || !ident.test(token.cssVariable) || seen.has(token.cssVariable)) {
      throw new Error('Invalid or duplicate CSS variable: ' + group + '.' + key);
    }
    const hasControlCharacter =
      typeof token.value === 'string' &&
      [...token.value].some((character) => character.codePointAt(0) < 32);
    if (
      typeof token.value !== 'string' ||
      !token.value.trim() ||
      /[;{}@<>]/.test(token.value) ||
      hasControlCharacter ||
      /url\s*\(|expression\s*\(|\/\*|\*\//i.test(token.value)
    ) {
      throw new Error('Unsafe/empty CSS value: ' + group + '.' + key);
    }
    seen.add(token.cssVariable);
    declarations.push('  ' + token.cssVariable + ': ' + token.value.trim() + ';');
    if (token.tailwindTheme !== undefined) {
      if (
        !ident.test(token.tailwindTheme) ||
        themeSeen.has(token.tailwindTheme) ||
        seen.has(token.tailwindTheme)
      ) {
        throw new Error('Invalid or duplicate Tailwind theme alias: ' + group + '.' + key);
      }
      // Breakpoints are resolved at build time; aliases through var() are not suitable.
      if (token.tailwindTheme.startsWith('--breakpoint-')) {
        throw new Error('Define breakpoint theme values as literals in input.css');
      }
      themeSeen.add(token.tailwindTheme);
      aliases.push('  ' + token.tailwindTheme + ': var(' + token.cssVariable + ');');
    }
  }
}
if (!declarations.length) {
  throw new Error('No tokens to generate');
}
for (const name of themeSeen) {
  if (seen.has(name)) {
    throw new Error('Theme alias collides with a token variable: ' + name);
  }
}
const css =
  '/* Generated from design-system.json; edit JSON and rebuild. */\n:root {\n' +
  declarations.join('\n') +
  '\n}\n' +
  (aliases.length ? '\n@theme inline {\n' + aliases.join('\n') + '\n}\n' : '');
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.writeFileSync(path.join(root, 'src', 'tokens.css'), css);
fs.copyFileSync(input, path.join(root, 'desigsystem.json'));
console.log('Generated src/tokens.css and synchronized desigsystem.json');
