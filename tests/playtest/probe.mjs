// Diagnostic: does the page draw at all on this node? Logs every console line and the GPU adapter.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
const require = createRequire('/node_modules/');
let chromium; for (const p of ['playwright-core', '/node_modules/playwright-core']) { try { ({ chromium } = require(p)); break; } catch {} }
const dir = resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const file = join(dir, path);
  if (path.startsWith('tests') || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log('gpu', gpu);
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('console', (m) => console.log(`[${m.type()}] ${m.text().slice(0, 300)}`));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load', timeout: 120000 });
console.log('adapter', await page.evaluate(async () => { try { const a = await navigator.gpu.requestAdapter(); return a ? 'yes' : 'none'; } catch (e) { return String(e); } }));
mkdirSync('out/probe', { recursive: true });
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f); else res(n / 5); }; requestAnimationFrame(f); }));
console.log('rAF per second', fps);
const pb = await page.getByRole('button', { name: 'Play', exact: true }).first().boundingBox();
await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2);
await page.getByText('1/5', { exact: false }).first().waitFor({ timeout: 60000 });
await page.waitForTimeout(3000);
const names = await page.getByRole('button').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return `${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)} @${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
console.log(names.join('\n'));
console.log(JSON.stringify(await page.evaluate(() => ({ dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvases: [...document.querySelectorAll('canvas')].map((c) => ({ w: c.width, h: c.height, r: JSON.stringify(c.getBoundingClientRect()), vis: getComputedStyle(c).visibility, op: getComputedStyle(c).opacity, bg: getComputedStyle(document.body).backgroundColor })), html: document.documentElement.className + ' ' + JSON.stringify(document.documentElement.dataset) }))));
for (const s of [5, 20, 40]) { await page.waitForTimeout(s === 5 ? 5000 : 15000); await page.screenshot({ path: `out/probe/${s}.png` }); console.log('state', await page.evaluate(() => document.documentElement.dataset.starhermit)); }
await close(); server.close();
