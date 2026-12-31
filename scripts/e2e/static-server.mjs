import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.glb', 'model/gltf-binary'],
  ['.gltf', 'model/gltf+json'],
  ['.bin', 'application/octet-stream'],
]);

function resolveInside(baseDir, relative) {
  const candidate = path.resolve(baseDir, relative);
  if (candidate !== baseDir && !candidate.startsWith(baseDir + path.sep)) return { error: 403 };
  let file = candidate;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return { error: 404 };
  return { file };
}

/**
 * Serve a built static directory at the root or beneath one configured prefix.
 * Optional mounts map extra URL prefixes to directories (for local measurement
 * fixtures). This is deliberately dependency-free and is shared by the
 * delivery smoke, browser acceptance suites, and the measurement harness.
 */
export async function startStaticServer(rootDir, options = {}) {
  const root = path.resolve(rootDir);
  const prefix = normalizePrefix(options.prefix ?? '/');
  const mounts = (options.mounts ?? []).map((mount) => ({
    prefix: normalizePrefix(mount.prefix),
    dir: path.resolve(mount.dir),
  }));
  const resolveRequestPath = (pathname) => {
    for (const mount of mounts) {
      if (pathname.startsWith(mount.prefix)) {
        return resolveInside(mount.dir, pathname.slice(mount.prefix.length) || 'index.html');
      }
    }
    if (prefix !== '/' && !pathname.startsWith(prefix)) return { error: 404 };
    const relative = prefix === '/' ? pathname.slice(1) : pathname.slice(prefix.length);
    return resolveInside(root, relative || 'index.html');
  };
  const server = http.createServer((request, response) => {
    try {
      const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(requestUrl.pathname);
      } catch {
        response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
        response.end('Bad request');
        return;
      }
      const resolved = resolveRequestPath(pathname);
      if (resolved.error === 403) {
        response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        response.end('Forbidden');
        return;
      }
      if (resolved.error) {
        response.writeHead(resolved.error, { 'content-type': 'text/plain; charset=utf-8' });
        response.end(resolved.error === 404 ? 'Not found' : 'Bad request');
        return;
      }
      const file = resolved.file;
      response.writeHead(200, {
        'content-type': MIME.get(path.extname(file).toLowerCase()) ?? 'application/octet-stream',
        'cache-control': 'no-store',
      });
      fs.createReadStream(file).pipe(response);
    } catch (error) {
      response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Server error');
      if (options.onError) options.onError(error);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Static server did not expose a TCP address.');
  return {
    url: `http://127.0.0.1:${address.port}${prefix}`,
    port: address.port,
    prefix,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

function normalizePrefix(value) {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}/`;
}
