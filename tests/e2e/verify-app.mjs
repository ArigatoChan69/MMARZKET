import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../..');
const require = createRequire(resolve(root, 'apps/web/package.json'));
const { chromium } = require('playwright-core');
const distDir = resolve(root, 'apps/web/dist');
const shotDir = resolve(root, 'docs/screenshots');
mkdirSync(shotDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const BASE_PREFIX = '/MMARZKET';

function startStaticServer() {
  return new Promise((resolvePromise) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let rel = urlPath.startsWith(BASE_PREFIX) ? urlPath.slice(BASE_PREFIX.length) : urlPath;
      if (!rel || rel === '/') rel = '/index.html';
      let filePath = resolve(distDir, '.' + rel);
      if (!existsSync(filePath) || filePath.endsWith('/')) {
        filePath = resolve(distDir, 'index.html');
      }
      try {
        const buf = readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
        res.end(buf);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolvePromise({ server, port: addr.port });
    });
  });
}

async function main() {
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}${BASE_PREFIX}`;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const consoleErrors = [];
  const pageErrors = [];
  const results = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const routes = [
      { path: '/', name: 'Overview', expectText: 'US Equity Research Desk', shot: 'desktop-overview-light.png' },
      { path: '/screener', name: 'Stock Screener', expectText: 'Stock Screener', shot: 'desktop-screener.png' },
      { path: '/stock/MSFT', name: 'Stock Research (MSFT)', expectText: 'Microsoft Corporation', shot: 'desktop-stock-research.png' },
      { path: '/valuation?symbol=MSFT', name: 'Valuation Lab', expectText: 'WACC × Terminal Growth Sensitivity Matrix', shot: 'desktop-valuation-lab.png' },
      { path: '/technical', name: 'Technical Analysis', expectText: 'Rule-Based Strategy Checklist', shot: null },
      { path: '/shariah', name: 'Shariah Centre', expectText: 'Shariah Compliance Centre', shot: 'desktop-shariah-centre.png' },
      { path: '/intelligence', name: 'Market Intelligence', expectText: 'Market & Geopolitical Intelligence', shot: null },
      { path: '/sectors', name: 'Sector Explorer', expectText: 'Sector Comparison Matrix', shot: null },
      { path: '/watchlist', name: 'Watchlist', expectText: 'Automated Shariah-Gated Research Lists', shot: null },
      { path: '/risk-calculator', name: 'Risk Calculator', expectText: 'Risk & Position Size Calculator', shot: 'desktop-risk-calculator.png' },
      { path: '/strategy-lab', name: 'Strategy Lab', expectText: 'INSUFFICIENT DATA FOR VALIDATED BACKTEST', shot: null },
      { path: '/methodology', name: 'Methodology', expectText: 'Calculation & Screening Methodology', shot: null },
      { path: '/updates', name: 'Update History', expectText: 'Snapshot Update History', shot: null },
    ];

    for (const r of routes) {
      await page.goto(`${baseUrl}${r.path}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(450);
      const body = await page.innerText('body');
      const ok = body.includes(r.expectText);
      results.push({ route: r.name, ok });
      if (!ok) throw new Error(`Route ${r.name} missing expected text: "${r.expectText}"`);
      if (r.shot) {
        await page.screenshot({ path: resolve(shotDir, r.shot), fullPage: false });
      }
    }

    // Verify interactive Screener preset filter
    await page.goto(`${baseUrl}/screener`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Shariah Verified' }).click();
    await page.waitForTimeout(250);
    const filteredText = await page.innerText('body');
    if (!filteredText.includes('Showing')) throw new Error('Screener filter summary missing');

    // Verify Dark Mode screenshot on Overview
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: /Switch to dark mode/i }).click();
    await page.waitForTimeout(350);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (!isDark) throw new Error('Dark mode toggle did not apply .dark class');
    await page.screenshot({ path: resolve(shotDir, 'desktop-overview-dark.png'), fullPage: false });
    // Toggle back to light
    await page.getByRole('button', { name: /Switch to light mode/i }).click();
    await page.waitForTimeout(200);

    // Responsive viewport checks
    const viewports = [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [360, 800],
    ];
    for (const [w, h] of viewports) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 4) {
        throw new Error(`Horizontal overflow (${overflow}px) detected on Overview at ${w}x${h}`);
      }
      if (w === 390) {
        await page.screenshot({ path: resolve(shotDir, 'mobile-overview.png'), fullPage: false });
        await page.goto(`${baseUrl}/screener`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        await page.screenshot({ path: resolve(shotDir, 'mobile-screener.png'), fullPage: false });
      }
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors detected: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }

    console.log(JSON.stringify({ passed: true, routesVerified: results.length, viewportsChecked: viewports.length, screenshotsCaptured: 9 }, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('E2E Verification Failed:', err);
  process.exit(1);
});
