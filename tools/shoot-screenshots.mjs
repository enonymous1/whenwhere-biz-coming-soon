#!/usr/bin/env node
// Shoot the coming-soon page's current screenshots: desktop + mobile.
//
// Usage (from the repo root):
//   node tools/shoot-screenshots.mjs [--url <http://...>] [--proxy <url>]
//                                     [--chrome <path>] [--out <dir>]
//
// By default it serves this repo over local HTTP and shoots that copy, so
// the pictures show exactly what is committed. Pass --url to shoot a live
// URL instead (e.g. https://enonymous1.github.io/whenwhere-biz-coming-soon/ after a push). --proxy hands a
// proxy to Chrome (needed on the dev box for the Google Fonts to load;
// on a normal machine leave it off). --chrome overrides Chrome discovery.
//
// Output (default: screenshots/ next to this script's repo root):
//   desktop.png        — 1440x900 viewport, dark mode, deviceScaleFactor 1
//   mobile.png         — 390x844 viewport, dark mode, deviceScaleFactor 2
//   desktop-light.png  — same viewport, light mode
//   mobile-light.png   — same viewport, light mode
//   manifest.json — the commit the shots were taken at, the date, and the
//     viewport + theme each shot used. A set is stale when a commit
//     touching index.html, style.css, app.js, or config.js is newer than
//     the manifest's commit; re-shoot, then move the superseded set into
//     screenshots/archive/ under their original names.
//
// Requires Node 20+ (global WebSocket) and a Chrome/Chromium binary.
// No dependencies.
import { spawn, spawnSync, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const URL_ARG = opt('--url');
const PROXY = opt('--proxy') || process.env.SCREENSHOT_PROXY || null;
const OUT = resolve(ROOT, opt('--out', 'screenshots'));

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function findChrome() {
  if (opt('--chrome')) return opt('--chrome');
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const home = process.env.HOME || '';
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [bin], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  // Playwright's Chromium cache (this dev box's usual location).
  try {
    const out = execSync(`ls -d ${home}/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1`, { encoding: 'utf8' }).trim();
    if (out && existsSync(out)) return out;
  } catch { /* none */ }
  return null;
}

function freePort() {
  return new Promise((res) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

function serve(root) {
  return new Promise((res) => {
    const server = createServer((req, rsp) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const path = join(root, rel);
      if (!path.startsWith(root)) { rsp.writeHead(403); rsp.end(); return; }
      try {
        if (!statSync(path).isFile()) { rsp.writeHead(404); rsp.end(); return; }
        rsp.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
        rsp.end(readFileSync(path));
      } catch { rsp.writeHead(404); rsp.end(); }
    });
    server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port }));
  });
}

const send = (ws, method, params = {}) => {
  const id = Math.floor(Math.random() * 1e9);
  return new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('CDP timeout: ' + method)), 30000);
    const h = (e) => {
      const d = JSON.parse(e.data);
      if (d.id === id) { clearTimeout(timer); ws.removeEventListener('message', h); d.error ? rej(new Error(d.error.message)) : res(d.result); }
    };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id, method, params }));
  });
};
const ev = (ws, expr) => send(ws, 'Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }).then((r) => r.result.value);

async function main() {
  const chromePath = findChrome();
  if (!chromePath) {
    console.error('No Chrome/Chromium found. Set CHROME_PATH or pass --chrome <path>.');
    process.exit(1);
  }
  let baseUrl = URL_ARG;
  let server = null;
  if (!baseUrl) {
    server = await serve(ROOT);
    baseUrl = `http://127.0.0.1:${server.port}/`;
  }
  const cdpPort = await freePort();
  const profileDir = mkdtempSync(join(tmpdir(), 'ww-shoot-'));
  const chromeArgs = ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`, 'about:blank'];
  if (PROXY) chromeArgs.push(`--proxy-server=${PROXY}`);
  const chrome = spawn(chromePath, chromeArgs, { stdio: 'ignore' });
  const jsErrors = [];
  try {
    await sleep(5000);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json();
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('No page target from Chrome');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, rej) => { ws.onopen = r; ws.onerror = rej; });
    ws.addEventListener('message', (e) => {
      try {
        const d = JSON.parse(e.data);
        if (d.method === 'Runtime.exceptionThrown') jsErrors.push(d.params.exceptionDetails.text || 'JS error');
      } catch { /* ignore */ }
    });
    await send(ws, 'Page.enable');
    await send(ws, 'Runtime.enable');

    const shoot = async (name, width, height, dsf, mobile) => {
      await send(ws, 'Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile });
      await send(ws, 'Page.navigate', { url: baseUrl });
      for (let i = 0; i < 20; i++) {
        await sleep(500);
        if (await ev(ws, `document.readyState === 'complete' && document.documentElement.classList.contains('has-sky')`)) break;
      }
      await Promise.race([ev(ws, `document.fonts.ready.then(() => true)`), sleep(5000)]);
      await sleep(1200); // let the starfield settle into a representative frame
      const shot = await send(ws, 'Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      writeFileSync(join(OUT, name), buf);
      console.log(`${name}: ${buf.length} bytes (${width}x${height}${mobile ? ', mobile' : ''})`);
    };

    // Dark first (the pair the README shows), then light — same
    // viewports, so the two themes sit side by side for comparison.
    for (const theme of ['dark', 'light']) {
      await send(ws, 'Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
      const suffix = theme === 'dark' ? '' : '-light';
      await shoot(`desktop${suffix}.png`, 1440, 900, 1, false);
      await shoot(`mobile${suffix}.png`, 390, 844, 2, true);
    }
    ws.close();
  } finally {
    chrome.kill();
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* ignore */ }
    if (server) server.server.close();
  }
  if (jsErrors.length) {
    console.error('JS errors on the page: ' + JSON.stringify(jsErrors));
    process.exit(1);
  }
  let commit = null;
  try { commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* not a git checkout */ }
  const manifest = {
    ...(URL_ARG ? { source: 'url', url: URL_ARG } : { source: 'local', commit }),
    taken: new Date().toISOString().slice(0, 10),
    theme: 'light,dark',
    shots: {
      desktop: { file: 'desktop.png', viewport: '1440x900', deviceScaleFactor: 1, theme: 'dark' },
      mobile: { file: 'mobile.png', viewport: '390x844', deviceScaleFactor: 2, theme: 'dark' },
      'desktop-light': { file: 'desktop-light.png', viewport: '1440x900', deviceScaleFactor: 1, theme: 'light' },
      'mobile-light': { file: 'mobile-light.png', viewport: '390x844', deviceScaleFactor: 2, theme: 'light' },
    },
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('manifest.json:', JSON.stringify(manifest));
  console.log('Done. Shots are in ' + OUT);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
