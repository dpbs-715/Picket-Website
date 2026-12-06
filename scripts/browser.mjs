import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
};

export async function serve(root) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = resolve(root, `.${decodeURIComponent(url.pathname)}${url.pathname.endsWith('/') ? 'index.html' : ''}`);
      if (!path.startsWith(`${root}${sep}`)) return response.writeHead(403).end();
      const file = await readFile(path);
      response.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' }).end(file);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() { server.closeAllConnections(); await new Promise((done) => server.close(done)); },
  };
}

export async function inChrome(run) {
  const profile = await mkdtemp(join(tmpdir(), 'picket-web-chrome-'));
  const child = spawn(chromePath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-background-timer-throttling', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let socket;
  try {
    const endpoint = await new Promise((done, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('Chrome did not start')), 8000);
      child.once('error', (error) => { clearTimeout(timer); reject(error); });
      child.stderr.on('data', (bytes) => {
        output += bytes;
        const address = output.match(/DevTools listening on ws:\/\/(127\.0\.0\.1:\d+)/);
        if (address) { clearTimeout(timer); done(`http://${address[1]}`); }
      });
    });
    const tabs = await (await fetch(`${endpoint}/json/list`)).json();
    socket = new WebSocket(tabs.find(({ type }) => type === 'page').webSocketDebuggerUrl);
    await new Promise((done, reject) => {
      socket.addEventListener('open', done, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    const pending = new Map();
    const errors = [];
    const requests = [];
    let nextId = 0;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
      if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      request(message);
    });
    const send = (method, params = {}) => new Promise((done, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Chrome timeout: ${method}`)); }, 12000);
      pending.set(id, ({ result, error }) => {
        clearTimeout(timer);
        if (error) reject(new Error(error.message));
        else done(result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    };
    const until = async (expression) => {
      const deadline = Date.now() + 7000;
      while (Date.now() < deadline) {
        if (await evaluate(expression)) return;
        await wait(50);
      }
      throw new Error(`Not ready: ${expression}`);
    };
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Network.enable');
    return await run({ send, evaluate, until, errors, requests });
  } finally {
    socket?.close();
    if (child.pid && child.exitCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      await Promise.race([exited, wait(2000)]);
    }
    await rm(profile, { recursive: true, force: true });
  }
}
