import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { reportCliFailure } from './lib/files.mjs';
import { isMainModule, isWithinDirectory, PROJECT_ROOT } from './lib/paths.mjs';

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8',
});

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseServerOptions(args = process.argv.slice(2), environment = process.env) {
  const options = { port: environment.PORT || '5173', host: '127.0.0.1' };
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag === '--strictPort') {
      continue;
    }
    if (flag !== '--host' && flag !== '--port') {
      throw new Error(`Unknown preview option: ${flag}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for ${flag}`);
    }
    options[flag.slice(2)] = value;
    index += 1;
  }
  if (!/^\d+$/.test(String(options.port))) {
    throw new Error('Port must be an integer from 1 to 65535');
  }
  options.port = Number(options.port);
  if (options.port < 1 || options.port > 65535) {
    throw new Error('Port must be an integer from 1 to 65535');
  }
  return options;
}

/** Reject traversal before URL normalization and check real paths to contain symlinks. */
export async function resolveRequestPath(root, requestUrl) {
  if (!requestUrl?.startsWith('/')) {
    throw new RequestError(400, 'Bad request');
  }
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.split('?')[0].split('#')[0]);
  } catch {
    throw new RequestError(400, 'Malformed URL');
  }
  if (pathname.includes('\0') || pathname.includes('\\')) {
    throw new RequestError(400, 'Bad request');
  }
  const parts = pathname.split('/');
  if (
    parts.some(
      (part) => part === '..' || (part.startsWith('.') && part !== '') || part === 'node_modules',
    )
  ) {
    throw new RequestError(403, 'Forbidden');
  }
  const path = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!isWithinDirectory(root, path)) {
    throw new RequestError(403, 'Forbidden');
  }
  const resolved = await realpath(path);
  if (!isWithinDirectory(root, resolved)) {
    throw new RequestError(403, 'Forbidden');
  }
  if (!(await stat(resolved)).isFile()) {
    throw new RequestError(404, 'Not found');
  }
  return resolved;
}

export async function createPreviewServer({ root = PROJECT_ROOT, onError = console.error } = {}) {
  const servedRoot = await realpath(root);
  return createServer(async (request, response) => {
    const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { ...headers, allow: 'GET, HEAD' });
      response.end('Method not allowed');
      return;
    }
    try {
      const path = await resolveRequestPath(servedRoot, request.url);
      const data = await readFile(path);
      response.writeHead(200, {
        ...headers,
        'content-type': MIME_TYPES[extname(path)] || 'application/octet-stream',
        'content-length': data.length,
      });
      response.end(request.method === 'HEAD' ? undefined : data);
    } catch (error) {
      const missing = ['ENOENT', 'ENOTDIR'].includes(error.code);
      const status = error instanceof RequestError ? error.status : missing ? 404 : 500;
      if (status === 500) {
        onError('Preview request failed', error);
      }
      response.writeHead(status, { ...headers, 'content-type': 'text/plain; charset=utf-8' });
      response.end(
        request.method === 'HEAD'
          ? undefined
          : status === 500
            ? 'Internal server error'
            : error instanceof RequestError
              ? error.message
              : 'Not found',
      );
    }
  });
}

if (isMainModule(import.meta.url)) {
  try {
    const { host, port } = parseServerOptions();
    const server = await createPreviewServer();
    server.on('error', (error) => reportCliFailure('Preview failed', error));
    server.listen(port, host, () => console.log(`AEROVA preview: http://${host}:${port}/`));
    const close = () => server.close();
    process.once('SIGINT', close);
    process.once('SIGTERM', close);
  } catch (error) {
    reportCliFailure('Preview failed', error);
  }
}
