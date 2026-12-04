import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import JSZip from 'jszip';
import { checkArtifact } from '../tools/check-artifact.mjs';
import {
  createPreviewServer,
  parseServerOptions,
  resolveRequestPath,
} from '../tools/dev-server.mjs';
import { collectSourceFiles, createArchive, isDeliverablePath } from '../tools/package.mjs';
import {
  escapeInlineScript,
  inspectGameHtml,
  replaceToken,
  REQUIRED_GAME_IDS,
} from '../tools/lib/html.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function validHtml() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fixture</title><style>body{color:white}</style></head><body>${REQUIRED_GAME_IDS.map((id) => `<div id="${id}"></div>`).join('')}<svg data-icon="heroicons:test" aria-hidden="true"></svg><script>const x = 'id="menu"';</script><!-- Tailwind Labs / three.js authors --></body></html>`;
}

async function temporaryDirectory(t) {
  const root = await mkdtemp(join(tmpdir(), 'aerova-tooling-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function put(root, path, contents) {
  const target = resolve(root, path);
  await mkdir(resolve(target, '..'), { recursive: true });
  await writeFile(target, contents);
}

test('template insertion preserves replacement-like text and escapes script terminators', () => {
  const script = `const text = "$& $' $\x60"; const tag = "</script>";`;
  const escaped = escapeInlineScript(script);
  const built = replaceToken('<script>{{SCRIPT}}</script>', '{{SCRIPT}}', escaped);
  assert.equal(built, `<script>${escaped}</script>`);
  assert.equal((built.match(/<\/script>/g) || []).length, 1);
  assert.throws(() => replaceToken('no token', '{{SCRIPT}}', 'x'), /Missing build token/);
});

test('HTML inspection distinguishes actual IDs from JavaScript text and rejects invalid markup', () => {
  assert.equal(inspectGameHtml(validHtml()).idCount, REQUIRED_GAME_IDS.length);
  assert.throws(
    () => inspectGameHtml(validHtml().replace('</body>', '<p id="menu"></p></body>')),
    /Duplicate HTML id/,
  );
  assert.throws(
    () =>
      inspectGameHtml(
        validHtml().replace('aria-hidden="true"', 'aria-hidden="true" aria-hidden="true"'),
      ),
    /duplicate-attribute/,
  );
  assert.throws(
    () => inspectGameHtml(validHtml().replace('<svg ', '<svg onclick="alert(1)" ')),
    /Inline event handler/,
  );
});

test('HTML inspection rejects runtime assets and uncompiled imports', () => {
  for (const asset of [
    '<script src="https://example.test/app.js"></script>',
    '<img src="texture.png">',
    '<link rel="stylesheet" href="theme.css">',
    '<link rel="preload" href="https://example.test/font.woff2">',
  ]) {
    assert.throws(
      () => inspectGameHtml(validHtml().replace('</body>', `${asset}</body>`)),
      /inline|embedded/i,
    );
  }
  assert.throws(
    () => inspectGameHtml(validHtml().replace('body{color:white}', '@import "theme.css";')),
    /Uncompiled stylesheet/,
  );
  assert.throws(
    () =>
      inspectGameHtml(validHtml().replace('body{color:white}', 'body{background:url(remote.png)}')),
    /CSS resource/,
  );
});

test('artifact check detects a stale publish file and token alias', async (t) => {
  const root = await temporaryDirectory(t);
  const html = validHtml();
  await Promise.all([
    put(root, 'index.html', html),
    put(root, 'dist/index.html', html),
    put(root, 'design-system.json', '{}\n'),
    put(root, 'desigsystem.json', '{}\n'),
  ]);
  assert.equal((await checkArtifact(root)).status, 'passed');
  await put(root, 'dist/index.html', `${html}\n`);
  await assert.rejects(checkArtifact(root), /published HTML differ/);
  await put(root, 'dist/index.html', html);
  await put(root, 'desigsystem.json', '{"stale":true}\n');
  await assert.rejects(checkArtifact(root), /alias differs/);
});

test('tool root resolution does not follow the invoking working directory', async (t) => {
  const elsewhere = await temporaryDirectory(t);
  const module = pathToFileURL(resolve(ROOT, 'tools/lib/paths.mjs')).href;
  const source = `import { projectPath } from ${JSON.stringify(module)}; console.log(projectPath('src/main.js'));`;
  const result = execFileSync(process.execPath, ['--input-type=module', '-e', source], {
    cwd: elsewhere,
    encoding: 'utf8',
  });
  assert.equal(result.trim(), resolve(ROOT, 'src/main.js'));
});

test('preview options validate port and preserve explicit host/managed-preview arguments', () => {
  assert.deepEqual(parseServerOptions([], {}), { port: 5173, host: '127.0.0.1' });
  assert.deepEqual(
    parseServerOptions(['--host', '0.0.0.0', '--port', '4173', '--strictPort'], { PORT: '8080' }),
    { port: 4173, host: '0.0.0.0' },
  );
  for (const args of [
    ['--port', '0'],
    ['--port', '65536'],
    ['--port', '5.5'],
    ['--host'],
    ['--unknown'],
  ]) {
    assert.throws(() => parseServerOptions(args, {}));
  }
});

test('preview path resolution blocks encoded traversal, private files and symlink escape', async (t) => {
  const root = await temporaryDirectory(t);
  await put(root, 'index.html', 'game');
  assert.equal(await resolveRequestPath(root, '/?q=one'), resolve(root, 'index.html'));
  for (const url of [
    '/../secrets',
    '/%2e%2e/secrets',
    '/a/%2e%2e/secrets',
    '/.env',
    '/.git/config',
    '/node_modules/private.json',
    '/%5c..%5csecret',
    '/%00',
    '/%zz',
  ]) {
    await assert.rejects(resolveRequestPath(root, url), (error) =>
      [400, 403].includes(error.status),
    );
  }
  const outside = await temporaryDirectory(t);
  await put(outside, 'private.txt', 'private');
  try {
    await symlink(resolve(outside, 'private.txt'), resolve(root, 'public.txt'));
  } catch (error) {
    if (error.code === 'EPERM') {
      t.diagnostic(
        'Symlink check unavailable without Windows symlink privileges; path checks ran.',
      );
      return;
    }
    throw error;
  }
  await assert.rejects(resolveRequestPath(root, '/public.txt'), (error) => error.status === 403);
});

function httpRequest(server, path, method = 'GET') {
  return new Promise((resolveRequest, reject) => {
    const req = request(
      { host: '127.0.0.1', port: server.address().port, path, method },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () =>
          resolveRequest({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });
}

test('preview HTTP server supports GET/HEAD and reports bad requests without exposing files', async (t) => {
  const root = await temporaryDirectory(t);
  await put(root, 'index.html', 'orbital');
  const server = await createPreviewServer({ root, onError: (message) => assert.fail(message) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolveClose) => server.close(resolveClose)));
  const game = await httpRequest(server, '/');
  assert.equal(game.status, 200);
  assert.equal(game.body, 'orbital');
  assert.equal(game.headers['x-content-type-options'], 'nosniff');
  const head = await httpRequest(server, '/', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], '7');
  assert.equal((await httpRequest(server, '/', 'POST')).status, 405);
  assert.equal((await httpRequest(server, '/missing')).status, 404);
  assert.equal((await httpRequest(server, '/%zz')).status, 400);
  assert.equal((await httpRequest(server, '/%2e%2e/private')).status, 403);
});

test('source packaging keeps repository configuration while excluding private and generated clutter', async (t) => {
  const root = await temporaryDirectory(t);
  for (const [path, contents] of [
    ['README.md', 'readme'],
    ['src/main.js', 'entry'],
    ['.gitignore', 'node_modules/'],
    ['.github/workflows/pages.yml', 'workflow'],
    ['dist/.nojekyll', ''],
    ['node_modules/private.json', '{}'],
    ['.env', 'private'],
    ['docs/old.zip', 'archive'],
    ['docs/qa-captures/private.json', '{}'],
    ['unknown/secrets.json', '{}'],
  ]) {
    await put(root, path, contents);
  }
  const files = await collectSourceFiles(root);
  assert.deepEqual(files.map(({ path }) => path).sort(), [
    '.github/workflows/pages.yml',
    '.gitignore',
    'README.md',
    'dist/.nojekyll',
    'src/main.js',
  ]);
  for (const path of [
    '../README.md',
    '/README.md',
    'src/../../secret.json',
    'src/a\\..\\secret.js',
    'src/.env.local',
    'node_modules/a.js',
  ]) {
    assert.equal(isDeliverablePath(path), false, path);
  }
});

test('ZIP bytes are reproducible and every member survives CRC-checked readback', async () => {
  const files = [
    { path: 'README.md', data: Buffer.from('hello') },
    { path: '.github/workflows/pages.yml', data: Buffer.from('workflow') },
  ];
  const first = await createArchive(files);
  const second = await createArchive([...files].reverse());
  assert(first.equals(second));
  const restored = await JSZip.loadAsync(first, { checkCRC32: true });
  assert.deepEqual(Object.keys(restored.files).sort(), [
    'aerova-orbital/.github/workflows/pages.yml',
    'aerova-orbital/README.md',
  ]);
  assert.equal(await restored.file('aerova-orbital/README.md').async('string'), 'hello');
  await assert.rejects(createArchive([{ path: '../README.md', data: 'bad' }]), /Unapproved/);
  await assert.rejects(createArchive([files[0], files[0]]), /Duplicate/);
});

test('token compiler writes into an explicit fixture root and rejects CSS injection', async (t) => {
  const root = await temporaryDirectory(t);
  const data = {
    tokens: { color: { primary: { cssVariable: '--test-primary', value: '#abcdef' } } },
  };
  const json = `${JSON.stringify(data)}\n`;
  await put(root, 'design-system.json', json);
  execFileSync(process.execPath, [resolve(ROOT, 'tools/generate-tokens.cjs'), root], {
    cwd: tmpdir(),
  });
  assert(
    (await readFile(resolve(root, 'src/tokens.css'), 'utf8')).includes('--test-primary: #abcdef;'),
  );
  assert.equal(await readFile(resolve(root, 'desigsystem.json'), 'utf8'), json);
  data.tokens.color.primary.value = '#fff; background: url(remote.png)';
  await put(root, 'design-system.json', JSON.stringify(data));
  assert.throws(
    () =>
      execFileSync(process.execPath, [resolve(ROOT, 'tools/generate-tokens.cjs'), root], {
        stdio: 'pipe',
      }),
    /Command failed/,
  );
});
