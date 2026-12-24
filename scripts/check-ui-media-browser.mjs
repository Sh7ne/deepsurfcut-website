import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json' };
let server;
const base = process.env.SITE_URL || await new Promise(done => {
  server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(root + sep)) throw new Error('Outside preview');
      response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      response.end(await readFile(file));
    } catch {
      response.statusCode = 404;
      response.end('Not found');
    }
  });
  server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`));
});
const evidence = process.env.UI_MEDIA_EVIDENCE;
if (evidence) await mkdir(evidence, { recursive: true });
let browser;
const errors = [];
async function imageReady(locator, width, height) {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate(img => img.decode());
  assert.deepEqual(await locator.evaluate(img => [img.naturalWidth, img.naturalHeight]), [width, height]);
}
async function noOverflow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  const skip = await page.locator('.skip-link').boundingBox();
  assert.ok(skip.y + skip.height <= 0, 'Unfocused skip link remains outside the viewport');
}
try {
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {});
  for (const width of [1440, 390, 320]) for (const [language, prefix, locale] of [['en', '/', 'en'], ['zh', '/zh/', 'zh'], ['de', '/de/', 'en']]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(base + prefix + '#product', { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('#product').count(), 1);
    for (const [panel, name] of [['review', 'overview'], ['export', 'export'], ['saved', 'saved']]) {
      await page.locator(`#tab-${panel}`).click();
      const region = page.locator(`#editor-${panel}`);
      assert.ok(await region.isVisible());
      const screen = region.locator('img.phone-screen');
      assert.equal(await screen.getAttribute('src'), `/assets/iphone-${name}-${locale}-20261224.webp`);
      await imageReady(screen, 960, 2086);
      const bezel = region.locator('img.phone-bezel');
      await imageReady(bezel, 960, 2003);
      const a = await screen.boundingBox(), b = await bezel.boundingBox();
      assert.ok(a.x > b.x && a.y > b.y && a.x + a.width < b.x + b.width && a.y + a.height < b.y + b.height);
      await noOverflow(page);
      if (evidence && width !== 320) await page.locator('#product').screenshot({ path: resolve(evidence, `${language}-${width}-${panel}.png`) });
    }
    for (const name of ['timeline', 'export']) {
      await page.locator(`#tab-mac-${name}`).click();
      const img = page.locator(`#mac-${name} img`);
      assert.equal(await img.getAttribute('src'), `/assets/mac-${name}-${locale}-20261224.webp`);
      await imageReady(img, 2304, 1489);
      await noOverflow(page);
      if (evidence && width === 1440) await page.locator('#platforms').screenshot({ path: resolve(evidence, `${language}-${width}-mac-${name}.png`) });
    }
    const social = await page.locator('meta[property="og:image"]').getAttribute('content');
    assert.ok(social.endsWith(`/social-preview-${locale}-20261224.jpg`));
    for (const guide of ['surf-video-editing/', 'portrait-follow/']) {
      await page.goto(base + prefix + guide, { waitUntil: 'domcontentloaded' });
      await imageReady(page.locator(`img[src="/assets/mac-timeline-${locale}-20261224.webp"]`), 2304, 1489);
      await noOverflow(page);
    }
    await page.close();
    console.log(`PASS current UI: ${language} at ${width}px`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  if (server) await new Promise(done => server.close(done));
}
