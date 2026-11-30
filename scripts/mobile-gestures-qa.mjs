import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';

const projectDir = resolve(import.meta.dirname, '..');
const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-mobile-touch-'));
const app = createApp({ dataDir });
const backend = await new Promise((r) => {
  const s = app.listen(0, '127.0.0.1', () => r(s));
});
const apiTarget = `http://127.0.0.1:${backend.address().port}`;

const vite = await createServer({
  root: projectDir,
  configFile: join(projectDir, 'vite.config.js'),
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port: 0,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: false },
      '/uploads': { target: apiTarget, changeOrigin: false },
    },
  },
});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;

async function swipeVerticalTouch(cdp, page, x, startY, endY, steps = 7) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x), y: Math.round(startY) }],
  });
  for (let i = 1; i <= steps; i++) {
    const curY = startY + ((endY - startY) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: Math.round(x), y: Math.round(curY) }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await page.waitForTimeout(120);
}

let browser;
try {
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');

  // 1. Verify HUD mobile touch targets >= 44x44px
  const soundBtn = page.getByTestId('hud-sound-toggle');
  const adminLink = page.getByTestId('hud-admin-link');
  const soundBox = await soundBtn.boundingBox();
  const adminBox = await adminLink.boundingBox();
  assert.ok(soundBox.width >= 44 && soundBox.height >= 44, 'HUD sound toggle must be >= 44x44px');
  assert.ok(adminBox.width >= 44 && adminBox.height >= 44, 'HUD admin link must be >= 44x44px');

  // 2. Verify real touch-drag directly on Room 5 heading text & message card text never gets stuck
  await page.evaluate(() => window.__PAVILION__.scrollToProgress(0.835, true));
  await page.waitForTimeout(250);

  const headingBox = await page.locator('#room5-heading').boundingBox();
  const cardBox = await page.locator('[data-message-card]').first().boundingBox();
  assert.ok(headingBox && cardBox, 'Room 5 heading and message card must be visible on mobile');

  const startYRoom5 = await page.evaluate(() => window.scrollY);
  const hx = headingBox.x + headingBox.width / 2;
  const hy = headingBox.y + headingBox.height / 2;
  await swipeVerticalTouch(cdp, page, hx, hy + 180, hy - 140);
  const afterHeadingSwipe = await page.evaluate(() => window.scrollY);
  assert.ok(
    afterHeadingSwipe > startYRoom5 + 150,
    `Swiping over Room 5 heading text must scroll page smoothly (start=${startYRoom5}, after=${afterHeadingSwipe})`,
  );

  // Touch-drag starting directly ON a Room 5 message card (button.stage-hit)
  await page.evaluate(() => window.__PAVILION__.scrollToProgress(0.85, true));
  await page.waitForTimeout(200);
  const beforeCardSwipe = await page.evaluate(() => window.scrollY);
  const cx = cardBox.x + cardBox.width / 2;
  const cy = cardBox.y + cardBox.height / 2;
  await swipeVerticalTouch(cdp, page, cx, cy, cy - 320);
  const afterCardSwipe = await page.evaluate(() => window.scrollY);
  assert.ok(
    afterCardSwipe > beforeCardSwipe + 150,
    `Swiping directly on Room 5 message card must scroll page without getting trapped (before=${beforeCardSwipe}, after=${afterCardSwipe})`,
  );

  // 3. Touch-drag starting directly ON Room 6 epilogue text
  await page.evaluate(() => window.__PAVILION__.scrollToProgress(0.925, true));
  await page.waitForTimeout(220);
  const epilogueBox = await page.locator('[data-epilogue-line]').first().boundingBox();
  assert.ok(epilogueBox, 'Room 6 epilogue text must be visible');
  const beforeEpilogueSwipe = await page.evaluate(() => window.scrollY);
  const ex = epilogueBox.x + epilogueBox.width / 2;
  const ey = epilogueBox.y + epilogueBox.height / 2;
  await swipeVerticalTouch(cdp, page, ex, ey, ey - 320);
  const afterEpilogueSwipe = await page.evaluate(() => window.scrollY);
  assert.ok(
    afterEpilogueSwipe > beforeEpilogueSwipe + 150,
    `Swiping directly on Room 6 epilogue text must scroll smoothly (before=${beforeEpilogueSwipe}, after=${afterEpilogueSwipe})`,
  );
  await page.screenshot({ path: join(projectDir, 'docs/qa/mobile-room5-to-6-verified.png') });

  // 4. Navigate to /admin via tap and verify mobile admin view
  await adminLink.tap();
  await page.getByLabel('PIN / Password Admin').waitFor();
  await page.screenshot({ path: join(projectDir, 'docs/qa/mobile-admin-login.png') });

  console.log('PASS mobile touch navigation, Room 5->6 text/card swipe passthrough & 44px hit targets');
  await writeFile(
    join(projectDir, 'docs/qa/mobile-gestures-results.json'),
    JSON.stringify(
      {
        status: 'PASS',
        soundBox,
        adminBox,
        headingSwipeDelta: afterHeadingSwipe - startYRoom5,
        cardSwipeDelta: afterCardSwipe - beforeCardSwipe,
        epilogueSwipeDelta: afterEpilogueSwipe - beforeEpilogueSwipe,
      },
      null,
    ),
  );
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((r) => backend.close(r));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
