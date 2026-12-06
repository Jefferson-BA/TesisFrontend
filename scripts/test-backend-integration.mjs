import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const frontend = fileURLToPath(new URL('..', import.meta.url));
const backend = resolve(
  process.env.BACKEND_PROJECT_DIR ||
    (existsSync(resolve(frontend, '..', 'backend', 'package.json'))
      ? resolve(frontend, '..', 'backend')
      : resolve(frontend, '..', '..', 'backend', 'backend')),
);
const fixture = resolve(backend, 'test/fixtures/frontend-contract-api.cjs');
const children = [];
const chatbotSecret = 'isolated-contract-chatbot-secret-at-least-32-characters';
function launch(args, options = {}) {
  const child = spawn(process.execPath, args, {
    cwd: frontend,
    stdio: 'inherit',
    windowsHide: true,
    ...options,
  });
  children.push(child);
  return child;
}
function completed(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`El proceso termino con codigo ${code}`)),
    );
  });
}
function cleanup() {
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } else child.kill('SIGTERM');
  }
}
process.once('SIGINT', () => {
  cleanup();
  process.exit(130);
});
process.once('SIGTERM', () => {
  cleanup();
  process.exit(143);
});

try {
  if (!existsSync(fixture) || !process.env.npm_execpath)
    throw new Error(
      'Ejecuta npm run test:integration con ambos repositorios presentes. Puedes configurar BACKEND_PROJECT_DIR.',
    );
  await completed(
    launch([process.env.npm_execpath, 'run', 'build'], { cwd: backend }),
  );
  const port = await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const api = launch([fixture], {
    cwd: backend,
    env: {
      ...process.env,
      CONTRACT_FRONTEND_ORIGIN: origin,
      CHATBOT_PROXY_SECRET: chatbotSecret,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const backendURL = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Nest no inicio dentro de 30 segundos')),
      30000,
    );
    let buffer = '';
    const fail = (error) => {
      clearTimeout(timer);
      reject(error);
    };
    api.once('error', fail);
    api.once('exit', (code) =>
      fail(new Error(`La API de prueba termino: ${code}`)),
    );
    api.stdout.on('data', (data) => {
      buffer += data.toString();
      while (buffer.includes('\n')) {
        const end = buffer.indexOf('\n');
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        try {
          const ready = JSON.parse(line);
          if (typeof ready.url === 'string') {
            clearTimeout(timer);
            resolve(ready.url);
          }
        } catch {
          /* Ignore framework startup output. */
        }
      }
    });
  });
  const web = launch(
    [
      resolve(frontend, 'node_modules/astro/bin/astro.mjs'),
      'dev',
      '--ignore-lock',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    {
      env: {
        ...process.env,
        API_URL: backendURL,
        PUBLIC_API_URL: backendURL,
        PUBLIC_ASSET_URL: backendURL,
        CHATBOT_PROXY_SECRET: chatbotSecret,
      },
    },
  );
  const deadline = Date.now() + 120000;
  let ready = false;
  while (Date.now() < deadline && web.exitCode === null) {
    try {
      ready = (
        await fetch(`${origin}/api/session`, {
          signal: AbortSignal.timeout(5000),
        })
      ).ok;
    } catch {
      /* Wait for Astro to start. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!ready) throw new Error('Astro no inicio correctamente');
  await completed(
    launch(
      [
        resolve(frontend, 'node_modules/vitest/vitest.mjs'),
        'run',
        '--config',
        'vitest.integration.config.ts',
      ],
      {
        env: {
          ...process.env,
          CONTRACT_FRONTEND_URL: origin,
          CONTRACT_BACKEND_URL: backendURL,
        },
      },
    ),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  cleanup();
}
