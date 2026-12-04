import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build as bundle } from 'esbuild';
import { buildCatalog } from './lib/catalog.mjs';
import {
  inspectGameHtml,
  replaceToken,
  escapeInlineScript,
  escapeInlineStyle,
} from './lib/html.mjs';
import { reportCliFailure, writeAtomic } from './lib/files.mjs';
import { isMainModule, PROJECT_ROOT } from './lib/paths.mjs';

const DEPENDENCY_NOTICES = Object.freeze(['three', 'heroicons', 'tailwindcss']);

function runNode(root, script, args = []) {
  execFileSync(process.execPath, [resolve(root, script), ...args], {
    cwd: root,
    stdio: 'inherit',
  });
}

async function readIcons(root, shell) {
  const names = new Set([...shell.matchAll(/\{\{icon:([a-z0-9-]+)\}\}/g)].map((match) => match[1]));
  return new Map(
    await Promise.all(
      [...names].map(async (name) => {
        const source = await readFile(
          resolve(root, `node_modules/heroicons/24/outline/${name}.svg`),
          'utf8',
        );
        const svg = source.replace('<svg ', `<svg data-icon="heroicons:${name}" class="icon" `);
        return [name, svg];
      }),
    ),
  );
}

/** Build the release from source. No timestamps or machine-specific paths enter the HTML. */
export async function buildProject(root = PROJECT_ROOT) {
  const packageJson = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  runNode(root, 'tools/generate-tokens.cjs', [root]);
  runNode(root, 'node_modules/@tailwindcss/cli/dist/index.mjs', [
    '-i',
    'src/input.css',
    '-o',
    'assets/css/app.css',
    '--minify',
  ]);

  const [bundled, shell, compiledCss, notices] = await Promise.all([
    bundle({
      absWorkingDir: root,
      entryPoints: ['src/main.js'],
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      minify: true,
      legalComments: 'inline',
      treeShaking: true,
      metafile: true,
      define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
    }),
    readFile(resolve(root, 'src/shell.html'), 'utf8'),
    readFile(resolve(root, 'assets/css/app.css'), 'utf8'),
    Promise.all(
      DEPENDENCY_NOTICES.map(async (name) => ({
        name,
        text: await readFile(resolve(root, `node_modules/${name}/LICENSE`), 'utf8'),
      })),
    ),
  ]);

  const externalImports = Object.values(bundled.metafile.outputs)
    .flatMap((output) => output.imports)
    .filter((entry) => entry.external);
  if (externalImports.length) {
    throw new Error('The game bundle contains external imports');
  }
  const icons = await readIcons(root, shell);
  const css = escapeInlineStyle(compiledCss);
  const script = escapeInlineScript(bundled.outputFiles[0].text);
  let html = shell;
  for (const [name, svg] of icons) {
    html = replaceToken(html, `{{icon:${name}}}`, svg);
  }
  html = replaceToken(html, '{{CSS}}', css);
  html = replaceToken(html, '{{SCRIPT}}', script);
  html = replaceToken(
    html,
    '{{LICENSES}}',
    notices
      .map(({ name, text }) => `${name}\n${text}`)
      .join('\n\n')
      .replaceAll('-->', '-- >'),
  );
  const report = inspectGameHtml(html);

  const manifest = {
    assets: [
      ...[...icons.keys()].map((name) => ({
        file: 'index.html',
        selector: `[data-icon="heroicons:${name}"]`,
        category: 'icon',
        source: `heroicons@${packageJson.devDependencies.heroicons}/24/outline/${name}.svg`,
        license: 'MIT',
        substitution: null,
      })),
      {
        file: 'src/rendering/webgl-renderer.js',
        category: 'procedural-graphics',
        source: 'Original procedural geometry and textures in the WebGL and Canvas renderers',
        license: 'Project MIT license',
        substitution:
          'Reference images are not embedded. Planet surfaces, spacecraft and launchpad are generated in code.',
      },
    ],
    externalAssets: 0,
    fonts: 'System fonts only',
  };

  const catalog = await buildCatalog({ root, css, icons });
  const outputs = [
    ['index.html', html],
    ['dist/index.html', html],
    ['dist/.nojekyll', ''],
    ['components.html', catalog],
    ['asset-manifest.json', `${JSON.stringify(manifest, null, 2)}\n`],
    ...notices.map(({ name, text }) => [`licenses/${name}-LICENSE.txt`, text]),
  ];
  for (const [path, contents] of outputs) {
    await writeAtomic(resolve(root, path), contents);
  }
  return { ...report, icons: icons.size, output: resolve(root, 'index.html') };
}

if (isMainModule(import.meta.url)) {
  try {
    const report = await buildProject();
    console.log(
      `Built one HTML: ${(report.bytes / 1024).toFixed(1)} KiB; ${report.icons} official inline icons.`,
    );
    console.log(`SHA-256: ${report.sha256}`);
  } catch (error) {
    reportCliFailure('Build failed', error);
  }
}
