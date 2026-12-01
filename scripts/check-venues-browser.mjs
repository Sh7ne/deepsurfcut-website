import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { access, readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { onRequest as renderMapRequest } from '../functions/RapidSurfingMap.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = resolve(root, 'dist');
const mapPath = '/RapidSurfingMap';
const regionalMaps = [
  { path: `${mapPath}?region=europe`, label: 'Europe', language: 'en', region: 'europe', id: 'wellenwerk-berlin', file: 'venues-europe.json' },
  { path: `${mapPath}?region=europe&lang=de`, label: 'Europa', language: 'de', region: 'europe', id: 'wellenwerk-berlin', file: 'venues-europe.json' },
  { path: `${mapPath}?region=north-america`, label: 'North America', language: 'en', region: 'north-america', id: 'wai-kai', file: 'venues-north-america.json' },
];
for (const region of regionalMaps) {
  region.count = JSON.parse(await readFile(resolve(root, 'content', region.file), 'utf8')).venues.length;
}
const data = JSON.parse(await readFile(resolve(root, 'content/venues.json'), 'utf8'));
const staticVenuePages = (await Promise.all([
  ['venues.json', 'zh', 'china'], ['venues-europe.json', 'en', 'europe'],
  ['venues-europe.json', 'de', 'europe'], ['venues-north-america.json', 'en', 'north-america'],
].map(async ([file, language, region]) => {
  const data = JSON.parse(await readFile(resolve(root, 'content', file), 'utf8'));
  return data.venues.map((venue) => ({ id: venue.id, language, region,
    path: `${language === 'zh' ? '/zh' : language === 'de' ? '/de' : ''}/rapid-surf-map/venues/${venue.id}/`,
    map: `${mapPath}?region=${region}${language === 'de' ? '&lang=de' : ''}#venue-${venue.id}`,
  }));
}))).flat();
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const headerRules = (await readFile(resolve(publicRoot, '_headers'), 'utf8')).split(/\r?\n/).reduce((rules, line) => {
  if (!line.trim() || line.trim().startsWith('#')) return rules;
  if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: [] });
  else rules.at(-1)?.headers.push(line.trim());
  return rules;
}, []);
let server;
const base = process.env.SITE_URL || await new Promise((done, reject) => {
  server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = decodeURIComponent(url.pathname);
      if (path === mapPath) {
        const mapRequest = new Request(url);
        mapRequest.cf = { country: request.headers['x-test-country'] || 'CN' };
        const result = await renderMapRequest({ request: mapRequest, env: { ASSETS: { fetch: async asset => {
          const name = asset.pathname === mapPath ? `${mapPath}.html` : asset.pathname;
          return new Response(await readFile(resolve(publicRoot, '.' + name)));
        } } } });
        response.writeHead(result.status, Object.fromEntries(result.headers));
        response.end(await result.text());
        return;
      }
      const file = resolve(publicRoot, '.' + (path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(publicRoot + sep)) throw new Error('outside preview');
      for (const rule of headerRules) {
        if (!rule.path.startsWith('/')) continue;
        const matches = rule.path.endsWith('*') ? path.startsWith(rule.path.slice(0, -1)) : path === rule.path;
        if (!matches) continue;
        for (const header of rule.headers) {
          if (header.startsWith('! ')) { response.removeHeader(header.slice(2)); continue; }
          const separator = header.indexOf(':');
          if (separator > 0) response.setHeader(header.slice(0, separator), header.slice(separator + 1).trim());
        }
      }
      response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      response.end(await readFile(file));
    } catch { response.statusCode = 404; response.end('Not found'); }
  });
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`));
});

let executablePath = process.env.BROWSER_PATH;
if (!executablePath && process.platform === 'darwin') {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  try { await access(chrome); executablePath = chrome; } catch { /* Fall back to installed Playwright Chromium. */ }
}
let browser;
try { browser = await chromium.launch(executablePath ? { executablePath } : {}); }
catch (error) {
  if (server) await new Promise((done) => server.close(done));
  throw error;
}
const errors = [], unexpectedRequests = [];
// Deterministic rendering tests do not repeatedly download public map tiles.
// A separate case below exercises a failed tile request and successful retry.
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZk0AAAAASUVORK5CYII=', 'base64');
const tiles = 'https://tile.openstreetmap.org/**';
const fulfillTile = (route) => route.fulfill({ status: 200, contentType: 'image/png', body: pixel });
const count = async (page, expected) => {
  await page.waitForFunction((n) => document.getElementById('result-count')?.textContent === String(n), expected);
  assert.equal(await page.locator('.venue-card:not([hidden])').count(), expected);
};
const noOverflow = async (page) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `horizontal overflow at ${page.url()}`);
const readMapGuide = async (page) => {
  const summary = page.locator('#venue-list > details#map-guide > summary');
  await summary.scrollIntoViewIfNeeded();
  assert.ok(await summary.isVisible(), 'the map guide is reachable inside the directory');
  await summary.focus();
  await page.keyboard.press('Enter');
  await page.locator('details#map-guide[open]').waitFor();
  assert.ok(await page.locator('#map-guide a[href*="surf-video-editing/"]').isVisible());
  assert.ok(await page.locator('#map-guide a[href*="portrait-follow/"]').isVisible());
  await noOverflow(page);
  await summary.focus();
  await page.keyboard.press('Enter');
  await page.locator('details#map-guide[open]').waitFor({ state: 'hidden' });
};
const mapPointIsVisible = (selector) => {
  const point = document.querySelector(selector)?.getBoundingClientRect();
  if (!point || point.width <= 0 || point.height <= 0 || point.top <= 1 || point.left < 0 || point.right > innerWidth || point.bottom >= innerHeight) return false;
  return [...document.querySelectorAll('.map-controls, #explore-sheet, .tab-bar, #about-open, .map-attribution, #provider-attribution, #selected-venue')].every((node) => {
    const style = getComputedStyle(node), rect = node.getBoundingClientRect();
    if (style.display === 'none' || style.visibility === 'hidden' || !rect.width || !rect.height) return true;
    return point.right <= rect.left || point.left >= rect.right || point.bottom <= rect.top || point.top >= rect.bottom;
  });
};
const openAbout = async (page) => {
  if (await page.locator('#about-dialog').evaluate((node) => node.open)) return;
  if (!await page.locator('#about-open').isVisible()) {
    await page.locator('.tab-bar [data-view="map"]').click();
    if (!await page.locator('#about-open').isVisible() && await page.locator('#sheet-handle').isVisible()) await page.locator('#sheet-handle').click();
  }
  await page.locator('#about-open').click();
  await page.locator('#about-dialog[open]').waitFor();
  assert.ok(await page.locator('#about-dialog #map-provider').isVisible());
};
const closeAbout = async (page) => {
  await page.locator('#about-close').click();
  await page.locator('#about-dialog[open]').waitFor({ state: 'hidden' });
  assert.ok(await page.locator('#about-open').evaluate((node) => node === document.activeElement), 'closing settings returns focus to the visible About button');
};
const ready = async (page, path = mapPath) => {
  await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
  await page.locator('html.enhanced').waitFor();
  await page.locator('.surf-marker').first().waitFor();
};
const newContext = async (options = {}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  context.on('page', (page) => page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`)));
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(base).origin) {
      if (url.pathname === '/api/maps/config') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        baidu: { enabled: false, ak: '' }, amap: { enabled: false, key: '', serviceHost: '/api/maps/amap/_AMapService' },
      }) });
      return route.continue();
    }
    unexpectedRequests.push(url.origin + url.pathname);
    return route.abort();
  });
  await context.route(tiles, fulfillTile);
  return context;
};

try {
  for (const width of [390, 1440]) {
    const context = await newContext({ viewport: { width, height: width < 768 ? 844 : 1000 } });
    const page = await context.newPage();
    await page.goto(new URL('/zh/', base).href, { waitUntil: 'domcontentloaded' });
    const footerEntry = page.locator(`.site-footer a[href="${mapPath}?region=china"]`);
    assert.equal(await footerEntry.count(), 1);
    await footerEntry.click();
    await page.waitForURL((url) => url.pathname === mapPath && !url.hash);
    await page.locator('html.enhanced').waitFor();
    await page.locator('.surf-marker').first().waitFor();
    assert.equal(await page.locator('header').count(), 0);
    assert.match(await page.locator('main h1').textContent(), /Rapid Surf Map/);
    assert.equal(await page.locator('#map-provider').isVisible(), false, 'provider settings stay inside the closed About dialog');
    assert.equal(await page.locator('#about-open').isVisible(), width >= 768);
    await openAbout(page);
    assert.equal(await page.locator('#about-dialog .about-home-link').getAttribute('href'), '/zh/');
    const aboutTarget = await page.locator('#about-open').boundingBox();
    assert.ok(aboutTarget && aboutTarget.width >= 44 && aboutTarget.height >= 44);
    const providerTarget = await page.locator('#map-provider').boundingBox();
    assert.ok(providerTarget && providerTarget.width >= 44 && providerTarget.height >= 44);
    await page.locator('#map-provider').focus();
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => ({
        inside: document.getElementById('about-dialog').contains(document.activeElement),
        browserChrome: document.activeElement === document.body && !document.hasFocus(),
      }));
      assert.ok(focus.inside || focus.browserChrome, 'the native modal prevents background page controls from receiving keyboard focus');
      if (focus.browserChrome) {
        // Native dialogs permit Chrome's own UI in the tab sequence; the next
        // page target must still be in the modal, never a background control.
        await page.keyboard.press('Tab');
        assert.ok(await page.evaluate(() => document.getElementById('about-dialog').contains(document.activeElement)));
      }
    }
    await closeAbout(page);
    await count(page, 11);
    await noOverflow(page);
    assert.ok(await page.locator('.map-attribution a[href="https://www.openstreetmap.org/copyright"]').isVisible());

    await page.locator('[data-view="list"]').click();
    await readMapGuide(page);
    if (width < 768) assert.equal(await page.locator('#about-open').isVisible(), false, 'About stays hidden while browsing the full list');
    await page.locator('#city-filters [data-city="北京"]').click();
    await count(page, 3);
    await page.locator('#city-filters [data-city="all"]').click();
    await page.locator('#search').fill('TOSWIM');
    await count(page, 1);
    assert.equal(await page.locator('.venue-card:not([hidden])').getAttribute('data-id'), 'surfpark-fengtai');
    await page.locator('#search').fill('no-such-venue-999');
    await count(page, 0);
    assert.ok(await page.locator('#empty-state').isVisible());
    await page.locator('#reset-filters').click();
    await count(page, 11);

    await page.locator('#filter-open').click();
    await page.locator('.environment-options label').filter({ has: page.locator('[value="outdoor"]') }).click();
    await page.locator('.switch-row').click();
    await page.locator('#filter-apply').click();
    await count(page, 3);
    await page.locator('#filter-open').click();
    await page.locator('#filter-reset').click();
    await page.locator('.environment-options label').filter({ has: page.locator('[value="indoor"]') }).click();
    await page.locator('#filter-apply').click();
    await count(page, 8);
    await page.locator('#filter-open').click();
    await page.locator('#filter-reset').click();
    await page.locator('#filter-apply').click();
    await count(page, 11);

    await page.locator('[data-open="back-to-sea"]').click();
    await page.locator('#venue-detail[open]').waitFor();
    assert.match(await page.locator('#detail-title').textContent(), /有浪岛/);
    assert.equal(new URL(await page.locator('#venue-detail .venue-page-link').getAttribute('href'), page.url()).pathname, '/zh/rapid-surf-map/venues/back-to-sea/');
    assert.equal(new URL(page.url()).hash, '#venue-back-to-sea');
    assert.equal(await page.locator('.navigation-links a').count(), 3);
    const baiduNavigation = new URL(await page.locator('.navigation-links a').first().getAttribute('href'));
    assert.equal(baiduNavigation.hostname, 'api.map.baidu.com');
    assert.equal(baiduNavigation.searchParams.get('coord_type'), 'wgs84');
    const amapNavigation = new URL(await page.locator('.navigation-links a[href^="https://uri.amap.com/"]').getAttribute('href'));
    assert.equal(amapNavigation.hostname, 'uri.amap.com');
    assert.equal(amapNavigation.searchParams.get('coordinate'), 'wgs84');
    assert.equal(await page.locator('[data-map-language], .language-menu, .detail-languages').count(), 0);
    await noOverflow(page);
    await page.keyboard.press('Escape');
    await page.locator('#venue-detail[open]').waitFor({ state: 'hidden' });
    await page.waitForURL((url) => url.hash === '');
    assert.equal(new URL(page.url()).hash, '');
    await ready(page, `${mapPath}#venue-hala-huzhou`);
    await page.locator('#venue-detail[open]').waitFor();
    assert.match(await page.locator('#detail-title').textContent(), /哈啦/);
    const baiduSearch = new URL(await page.locator('.navigation-links a').first().getAttribute('href'));
    assert.equal(baiduSearch.hostname, 'api.map.baidu.com');
    assert.equal(baiduSearch.pathname, '/place/search');
    const amapSearch = new URL(await page.locator('.navigation-links a[href^="https://uri.amap.com/"]').getAttribute('href'));
    assert.equal(amapSearch.hostname, 'uri.amap.com');
    assert.equal(amapSearch.pathname, '/search');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#venue-detail[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[data-view="list"]').click();
    await page.locator('[data-open="back-to-sea"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#venue-detail[open]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-open="back-to-sea"]').evaluate((node) => node === document.activeElement), true, 'closing detail restores keyboard focus');
    await context.close();
    console.log(`PASS Chinese footer entry, map search, city/setting filters, details, keyboard, deep links: ${width}px`);
  }

  for (const reducedMotion of ['reduce', 'no-preference']) {
    const interaction = await newContext({ viewport: { width: 390, height: 844 }, reducedMotion });
    const phone = await interaction.newPage();
    await phone.goto(new URL('/zh/', base).href);
    await ready(phone);
    assert.equal(await phone.locator('#about-open').isVisible(), false);
    await phone.locator('#sheet-handle').click();
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'low');
    assert.ok(await phone.locator('#about-open').isVisible());
    await phone.locator('#sheet-handle').click();
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'half');
    assert.equal(await phone.locator('#about-open').isVisible(), false);
    await phone.locator('#sheet-handle').press('ArrowUp');
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'full');
    await phone.locator('.sheet-header h2').click();
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'full', 'ordinary clicks do not switch tabs');
    await phone.locator('#sheet-handle').click();
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'low');
    assert.ok(await phone.locator('#about-open').isVisible());
    await phone.locator('.tab-bar [data-view="map"]').click();
    await phone.locator('#search').click();
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'full', 'search keeps the list expanded');
    await phone.locator('#city-filters [data-city="北京"]').click();
    await count(phone, 3);
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'full', 'city filtering preserves the panel position');

    for (const selector of ['#sheet-handle', '#filter-open', '#locate', '#fit-map', '.venue-card:not([hidden]) .save-button', '.chip']) {
      const size = await phone.locator(selector).first().boundingBox();
      assert.ok(size && size.width >= 44 && size.height >= 44, `${selector}: touch target is at least 44px`);
    }
    await phone.locator('[data-locate="back-to-sea"]').click();
    assert.equal(await phone.locator('#venue-detail').evaluate(node => node.open), false);
    assert.equal(new URL(phone.url()).hash, '', 'location selection adds no detail/history entry');
    await phone.waitForFunction(mapPointIsVisible, '[data-marker-venue="back-to-sea"].selected');
    assert.ok(await phone.locator('#selected-venue').isVisible());
    await phone.locator('#selected-venue-info').click();
    await phone.locator('#show-on-map').click();
    await phone.waitForURL((url) => url.hash === '');
    await phone.waitForFunction(mapPointIsVisible, '[data-marker-venue="back-to-sea"].selected');
    assert.equal(await phone.locator('#venue-back-to-sea').getAttribute('aria-current'), 'location');
    assert.equal(await phone.locator('#explore-sheet').getAttribute('data-snap'), 'low');

    const pin = phone.locator('[data-marker-venue="back-to-sea"]');
    await pin.focus();
    await phone.keyboard.press('Enter');
    assert.equal(await phone.locator('#venue-detail').evaluate(node => node.open), false, 'marker selection keeps the map visible');
    await phone.locator('#selected-venue-info').click();
    await phone.locator('#venue-detail[open]').waitFor();
    await phone.keyboard.press('Escape');
    await phone.waitForURL((url) => url.hash === '');
    assert.ok(await phone.locator('#selected-venue-info').evaluate(node => node === document.activeElement), 'closing details returns focus to More info');

    await pin.press('Space');
    await phone.locator('#selected-venue-info').click();
    await phone.locator('#venue-detail[open]').waitFor();
    await phone.goBack();
    await phone.locator('#venue-detail[open]').waitFor({ state: 'hidden' });
    await phone.goForward();
    await phone.locator('#venue-detail[open]').waitFor();
    assert.match(await phone.locator('#detail-title').textContent(), /有浪岛/);
    await phone.keyboard.press('Escape');
    await phone.waitForURL((url) => url.hash === '');
    await phone.goBack();
    assert.equal(new URL(phone.url()).pathname, '/zh/', 'closing details leaves no duplicate map history entries');
    await interaction.close();
    console.log(`PASS phone panel stability, touch targets, selected pin framing, marker focus and history: ${reducedMotion}`);
  }

  const context = await newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (value) => { window.testCopiedText = value; } }, configurable: true });
  });
  const page = await context.newPage();
  await ready(page);
  await page.locator('[data-view="list"]').click();
  await page.locator('[data-open="back-to-sea"]').click();
  await page.locator('#venue-detail [data-save="back-to-sea"]').click();
  assert.equal(await page.locator('#venue-detail [data-save="back-to-sea"]').getAttribute('aria-pressed'), 'true');
  await page.locator('#share-venue').click();
  assert.equal(await page.evaluate(() => window.testCopiedText), 'https://deepsurf.app/zh/rapid-surf-map/venues/back-to-sea/');
  await page.locator('#copy-address').click();
  assert.equal(await page.evaluate(() => window.testCopiedText), data.venues.find((v) => v.id === 'back-to-sea').address);
  await page.keyboard.press('Escape');
  await page.locator('[data-view="saved"]').click();
  await count(page, 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-view="saved"]').click();
  await count(page, 1);
  await page.goto(new URL('/zh/', base).href);
  await ready(page);
  await page.locator('[data-view="saved"]').click();
  await count(page, 1);
  await page.locator('.venue-card [data-save="back-to-sea"]').click();
  await count(page, 0);
  assert.ok(await page.locator('#empty-state').isVisible());
  await page.locator('[data-view="list"]').click();
  await page.locator('[data-open="back-to-sea"]').click();
  await page.goBack({ waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('#venue-detail').evaluate((node) => node.open), false);
  await context.close();
  console.log('PASS favorites persist across reload/revisit, canonical sharing and address copy, browser back');

  const cached = await newContext({ viewport: { width: 390, height: 844 } });
  await cached.addInitScript(() => {
    const parse = JSON.parse;
    JSON.parse = function (value, ...options) {
      const result = parse.call(this, value, ...options);
      if (result?.labels && Array.isArray(result.venues)) result.venues.forEach((venue) => { delete venue.detailUrl; });
      return result;
    };
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (value) => { window.testCopiedText = value; } }, configurable: true });
  });
  const cachedPage = await cached.newPage();
  await ready(cachedPage, `${mapPath}?region=china#venue-back-to-sea`);
  await cachedPage.locator('#share-venue').click();
  assert.equal(await cachedPage.evaluate(() => window.testCopiedText), `https://deepsurf.app${mapPath}?region=china#venue-back-to-sea`, 'old cached records without detailUrl retain their stable map/hash share link');
  await cached.close();
  console.log('PASS sharing prefers the canonical venue page and preserves the old cached map/hash fallback');

  const denied = await newContext({ viewport: { width: 390, height: 844 } });
  await denied.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) => error({ code: 1 });
  });
  const deniedPage = await denied.newPage();
  await ready(deniedPage);
  await deniedPage.locator('#locate').click();
  assert.match(await deniedPage.locator('#toast').textContent(), /未获得定位权限/);
  assert.equal(await deniedPage.locator('#locate').isDisabled(), false);
  await count(deniedPage, 11);
  await denied.close();

  const located = await newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 39.952171, longitude: 116.535415 } });
  const locatedPage = await located.newPage();
  await ready(locatedPage);
  await locatedPage.locator('#locate').click();
  await locatedPage.waitForFunction(() => document.getElementById('sort').value === 'nearest');
  assert.equal(await locatedPage.locator('.venue-card:not([hidden])').first().getAttribute('data-id'), 'back-to-sea');
  assert.match(await locatedPage.locator('.venue-card:not([hidden]) .venue-distance').first().textContent(), /0\.0 km/);
  await locatedPage.locator('.tab-bar [data-view="saved"]').click();
  await count(locatedPage, 0);
  await locatedPage.locator('#sheet-handle').click();
  assert.equal(await locatedPage.locator('body').getAttribute('data-view'), 'saved');
  await locatedPage.locator('#locate').click();
  await locatedPage.waitForFunction(() => document.body.dataset.view === 'map');
  await count(locatedPage, 11);
  await locatedPage.waitForFunction(mapPointIsVisible, '.leaflet-overlay-pane path');
  await located.close();
  console.log('PASS denied location fallback and granted location/nearest sorting');

  const failedTiles = await newContext({ viewport: { width: 390, height: 844 } });
  await failedTiles.unroute(tiles);
  await failedTiles.route(tiles, (route) => route.abort());
  const offline = await failedTiles.newPage();
  await ready(offline);
  await offline.locator('#map-message.error').waitFor();
  await offline.locator('[data-view="list"]').click();
  await offline.locator('#search').fill('哈啦');
  await count(offline, 1);
  await offline.locator('[data-open="hala-huzhou"]').click();
  assert.ok(await offline.locator('.navigation-links a').first().isVisible());
  await offline.keyboard.press('Escape');
  await offline.locator('[data-view="map"]').click();
  await failedTiles.unroute(tiles);
  await failedTiles.route(tiles, fulfillTile);
  await offline.locator('#map-retry').click();
  await offline.locator('#map-message').waitFor({ state: 'hidden' });
  await failedTiles.close();
  console.log('PASS failed map tiles retain search/details/navigation; retry recovers');

  const narrow = await newContext({ viewport: { width: 320, height: 568 } });
  const narrowPage = await narrow.newPage();
  for (const path of [mapPath]) {
    await ready(narrowPage, path);
    await noOverflow(narrowPage);
    await narrowPage.locator('.tab-bar [data-view="list"]').click();
    await narrowPage.locator('[data-open="back-to-sea"]').click();
    await noOverflow(narrowPage);
    await narrowPage.keyboard.press('Escape');
    await narrowPage.locator('#search').fill('no-such-venue-999');
    await count(narrowPage, 0);
    await narrowPage.locator('#reset-filters').click();
    await count(narrowPage, 11);
    await narrowPage.locator('#sheet-handle').press('ArrowDown');
    assert.equal(await narrowPage.locator('#explore-sheet').getAttribute('data-snap'), 'low');
    assert.ok(await narrowPage.locator('#search').evaluate((node) => {
      const search = node.getBoundingClientRect();
      const sheet = document.getElementById('explore-sheet').getBoundingClientRect();
      return search.top >= sheet.top && search.bottom < sheet.bottom;
    }), 'collapsed sheet keeps its search field visible');
  }
  await narrow.close();

  const shortScreen = await newContext({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  const shortPage = await shortScreen.newPage();
  await ready(shortPage);
  await shortPage.locator('.tab-bar [data-view="list"]').click();
  await shortPage.locator('[data-open="back-to-sea"]').click();
  await shortPage.locator('#venue-detail[open]').waitFor();
  await shortPage.locator('#show-on-map').click();
  await shortPage.locator('#venue-detail[open]').waitFor({ state: 'hidden' });
  await shortPage.waitForURL((url) => !url.hash);
  assert.equal(await shortPage.locator('body').getAttribute('data-view'), 'map');
  assert.equal(await shortPage.locator('#explore-sheet').getAttribute('data-snap'), 'low');
  await shortPage.waitForFunction(mapPointIsVisible, '[data-marker-venue="back-to-sea"].selected');
  await shortScreen.close();
  console.log('PASS 320×568 show-on-map closes details, lowers the panel, and keeps the selected pin fully visible');

  const landscapeMap = await newContext({ viewport: { width: 667, height: 375 }, reducedMotion: 'reduce' });
  const landscapeMapPage = await landscapeMap.newPage();
  await ready(landscapeMapPage);
  await landscapeMapPage.locator('.tab-bar [data-view="list"]').click();
  await landscapeMapPage.locator('[data-open="back-to-sea"]').click();
  await landscapeMapPage.locator('#venue-detail[open]').waitFor();
  await landscapeMapPage.locator('#show-on-map').click();
  await landscapeMapPage.locator('#venue-detail[open]').waitFor({ state: 'hidden' });
  await landscapeMapPage.waitForURL((url) => !url.hash);
  assert.equal(await landscapeMapPage.locator('body').getAttribute('data-view'), 'map');
  assert.equal(await landscapeMapPage.locator('#explore-sheet').evaluate((node) => getComputedStyle(node).display), 'none');
  assert.ok(await landscapeMapPage.locator('#about-open').isVisible());
  await landscapeMapPage.waitForFunction(mapPointIsVisible, '[data-marker-venue="back-to-sea"].selected');
  await landscapeMap.close();
  console.log('PASS 667×375 show-on-map hides the sheet and frames the selected pin between top controls and tabs');

  const landscapeList = await newContext({ viewport: { width: 844, height: 390 }, reducedMotion: 'reduce' });
  const landscapeListPage = await landscapeList.newPage();
  await ready(landscapeListPage);
  await landscapeListPage.locator('.tab-bar [data-view="list"]').click();
  await count(landscapeListPage, 11);
  const assertReachableVenue = async (id) => {
    const link = landscapeListPage.locator(`.venue-card [data-open="${id}"]`);
    await link.scrollIntoViewIfNeeded();
    assert.ok(await link.evaluate((node) => {
      const card = node.getBoundingClientRect();
      const sheet = document.getElementById('explore-sheet').getBoundingClientRect();
      const hit = document.elementFromPoint((card.left + card.right) / 2, (card.top + card.bottom) / 2);
      return card.width > 0 && card.height > 0
        && card.top >= Math.max(0, sheet.top) - 1 && card.bottom <= Math.min(innerHeight, sheet.bottom) + 1
        && card.left >= Math.max(0, sheet.left) - 1 && card.right <= Math.min(innerWidth, sheet.right) + 1
        && hit && node.contains(hit);
    }), `${id}: the scrolled venue link must be inside the viewport and sheet, and reachable without clipping`);
  };
  // Use the first, a middle, and the final directory venue so Saved also needs scrolling.
  for (const venueId of [data.venues[0].id, data.venues[Math.floor(data.venues.length / 2)].id, data.venues.at(-1).id]) {
    await assertReachableVenue(venueId);
    await landscapeListPage.locator(`.venue-card [data-save="${venueId}"]`).click();
  }
  assert.ok(await landscapeListPage.locator('#explore-sheet').evaluate((node) => node.scrollTop > 0), 'the short landscape sheet scrolls to later list entries');
  await landscapeListPage.locator('.tab-bar [data-view="saved"]').click();
  await count(landscapeListPage, 3);
  await assertReachableVenue('qingyuwan-kunming');
  assert.ok(await landscapeListPage.locator('#explore-sheet').evaluate((node) => node.scrollTop > 0), 'saved venues remain reachable by scrolling');
  await landscapeListPage.locator('[data-open="qingyuwan-kunming"]').click();
  await landscapeListPage.locator('#venue-detail[open]').waitFor();
  assert.match(await landscapeListPage.locator('#detail-title').textContent(), /青鱼湾/);
  await landscapeList.close();
  console.log('PASS 844×390 list and saved venues scroll into an unclipped, clickable visible area');

  for (const width of [390, 1440]) {
    const regional = await newContext({ viewport: { width, height: 844 } });
    const page = await regional.newPage();
    for (const { path, label, language, region, id, count: total } of regionalMaps) {
      const requests = [];
      const observe = request => requests.push(new URL(request.url()).pathname);
      page.on('request', observe);
      await ready(page, `${path}#venue-${id}`);
      await page.locator('#venue-detail[open]').waitFor();
      assert.equal(await page.locator('#map').getAttribute('data-provider'), 'osm');
      assert.ok(!requests.includes('/api/maps/config'), 'international editions do not load domestic map configuration');
      assert.equal(await page.locator('.edition-nav:not(.language-nav) [aria-current]').textContent(), label);
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `https://deepsurf.app${path}`);
      assert.doesNotMatch(await page.locator('#detail-content').textContent(), /[\u3400-\u9fff]/u);
      const detail = page.locator('#detail-content');
      if (language === 'de') assert.match(await detail.textContent(), /Anfahrt|Offizielle Website/);
      assert.equal(await detail.locator('.venue-website').count(), 1);
      assert.equal(await detail.locator('a[href^="tel:"]').count(), 1);
      assert.equal(await detail.locator('a[href^="mailto:"]').count(), 1);
      assert.equal(await detail.locator('button[data-contact-email]').count(), 0);
      const email = detail.locator('a[href^="mailto:"]');
      assert.ok((await email.textContent()).includes((await email.getAttribute('href')).slice(7)));
      if (region === 'europe') assert.equal(await page.locator('.language-nav [aria-current]').getAttribute('lang'), language);
      await count(page, total);
      assert.equal(await page.locator('#venue-detail a[href^="https://www.google.com/maps/search/"]').count(), 1);
      if (await page.locator('#venue-detail [data-save]').getAttribute('aria-pressed') !== 'true') await page.locator('#venue-detail [data-save]').click();
      const stored = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('deepsurf.venues.saved.v1')));
      assert.ok(stored.includes(`deepsurf.venues.saved.v1.${region === 'north-america' ? 'usa' : region}`));
      assert.ok(!stored.includes('deepsurf.venues.saved.v1'));
      await noOverflow(page);
      await page.locator('#detail-close').click();
      await page.locator('#venue-detail[open]').waitFor({ state: 'hidden' });
      await page.locator('[data-view="list"]').click();
      await readMapGuide(page);
      page.off('request', observe);
    }
    await regional.close();
  }

  const touch = await newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await touch.addInitScript(() => {
    let leaflet;
    Object.defineProperty(window, 'L', {
      configurable: true,
      get: () => leaflet,
      set(value) {
        leaflet = value;
        const createMap = value.map;
        value.map = (...args) => {
          const map = createMap(...args);
          window.testGestureMap = map;
          return map;
        };
      },
    });
  });
  const touchPage = await touch.newPage();
  await ready(touchPage, mapPath + '?region=north-america');
  await touchPage.locator('.tab-bar [data-view="list"]').tap();
  await touchPage.locator('[data-locate="wai-kai"]').tap();
  await touchPage.waitForFunction(mapPointIsVisible, '[data-marker-venue="wai-kai"].selected');
  assert.equal(await touchPage.locator('#venue-detail').evaluate(node => node.open), false);
  assert.ok(await touchPage.locator('#selected-venue-info').isVisible());
  for (const selector of ['#selected-venue-info', '#clear-selection']) {
    assert.ok(await touchPage.locator(selector).evaluate(node => {
      const bounds = node.getBoundingClientRect();
      const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      return bounds.height >= 44 && node.contains(hit);
    }), selector + ' is an unobstructed touch target');
  }
  const zoom = () => touchPage.evaluate(() => window.testGestureMap.getZoom());
  const tapTwice = async () => {
    await touchPage.touchscreen.tap(60, 150);
    await touchPage.waitForTimeout(90);
    await touchPage.touchscreen.tap(60, 150);
    await touchPage.waitForTimeout(750);
  };
  let before = await zoom();
  await tapTwice();
  assert.equal(await zoom(), before + 1, 'native touch double tap zooms once, without the fallback adding another level');
  await touchPage.evaluate(() => window.testGestureMap.doubleClickZoom.disable());
  before = await zoom();
  await tapTwice();
  assert.equal(await zoom(), before + 1, 'the fallback supports double tap when the SDK does not handle it');

  const cdp = await touch.newCDPSession(touchPage);
  const startCenter = await touchPage.evaluate(() => window.testGestureMap.getCenter());
  before = await zoom();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 80, y: 190, id: 1 }] });
  for (let step = 1; step <= 6; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 80 + step * 12, y: 190 + step * 5, id: 1 }] });
    await touchPage.waitForTimeout(25);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touchPage.waitForTimeout(500);
  assert.notDeepEqual(await touchPage.evaluate(() => window.testGestureMap.getCenter()), startCenter, 'one-finger drag pans the map');
  assert.equal(await zoom(), before, 'dragging never becomes a double tap');

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 180, id: 1 }, { x: 190, y: 180, id: 2 }] });
  for (let step = 1; step <= 6; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 110 - step * 9, y: 180, id: 1 }, { x: 190 + step * 9, y: 180, id: 2 }] });
    await touchPage.waitForTimeout(25);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touchPage.waitForTimeout(750);
  assert.ok(await zoom() > before, 'two-finger pinch remains available');
  await touchPage.screenshot({ path: '/private/tmp/deepsurf-map-location-mobile.png' });
  await touchPage.locator('#selected-venue-info').tap();
  await touchPage.locator('#venue-detail[open]').waitFor();
  assert.equal(await touchPage.locator('#detail-content a[href^="mailto:"]').count(), 1);
  await touch.close();
  console.log('PASS location-first touch selection, separate More info, native/fallback double tap, one-finger pan and pinch zoom');

  const photoContext = await newContext({ viewport: { width: 390, height: 844 } });
  const photoPage = await photoContext.newPage();
  await ready(photoPage, `${mapPath}?region=europe&lang=de#venue-jochen-schweizer-arena`);
  const photo = photoPage.locator('#venue-detail .venue-photo img');
  await photo.waitFor();
  await photoPage.waitForFunction(() => document.querySelector('#venue-detail .venue-photo img')?.naturalWidth > 0);
  assert.match(await photo.getAttribute('alt'), /Außenansicht der Anlage/);
  assert.equal(await photoPage.locator('#venue-detail .venue-photo figcaption a[href^="https://creativecommons.org/"]').count(), 1);
  await noOverflow(photoPage);
  await photoContext.close();

  const geo = await newContext({ extraHTTPHeaders: { 'x-test-country': 'CA' } });
  const geoPage = await geo.newPage();
  await ready(geoPage);
  await count(geoPage, regionalMaps.find(region => region.region === 'north-america').count);
  for (const id of ['oasis-surf', 'aloha-surf']) {
    await ready(geoPage, `${mapPath}?region=usa#venue-${id}`);
    await geoPage.locator('#venue-detail[open]').waitFor();
    assert.equal(await geoPage.locator('#detail-content .venue-website').count(), 1);
    assert.equal(await geoPage.locator('#detail-content a[href^="tel:"]').count(), 1);
  }
  await ready(geoPage, `${mapPath}#venue-back-to-sea`);
  await geoPage.waitForURL(url => url.searchParams.get('region') === 'china');
  await geoPage.locator('#venue-detail[open]').waitFor();
  await geo.close();

  const detailLinks = await newContext({ viewport: { width: 1440, height: 1000 } });
  const linksPage = await detailLinks.newPage();
  for (const spec of staticVenuePages.filter((venue) => ['back-to-sea', 'wellenwerk-berlin', 'wai-kai'].includes(venue.id))) {
    await ready(linksPage, spec.map);
    await linksPage.locator('#venue-detail[open]').waitFor();
    const modalLink = linksPage.locator('#venue-detail .venue-page-link');
    assert.equal(new URL(await modalLink.getAttribute('href'), linksPage.url()).pathname, spec.path);
    await modalLink.focus(); await linksPage.keyboard.press('Enter');
    await linksPage.waitForURL((url) => url.pathname === spec.path);
    assert.equal(await linksPage.locator('html').getAttribute('lang'), spec.language === 'zh' ? 'zh-Hans' : spec.language);
    assert.equal(await linksPage.locator('link[rel="canonical"]').getAttribute('href'), `https://deepsurf.app${spec.path}`);
    assert.ok(await linksPage.locator('main h1').isVisible());
    const mapLink = linksPage.locator(`a[href="https://deepsurf.app${spec.map}"]`).first();
    // The original canonical return link is absolute; exercise its navigation
    // against this local fixture after checking its public region/lang/hash.
    await mapLink.focus();
    await mapLink.evaluate((node, href) => { node.href = href; }, new URL(spec.map, base).href);
    await linksPage.keyboard.press('Enter');
    await linksPage.waitForURL((url) => url.pathname === mapPath && url.hash === `#venue-${spec.id}`);
    await linksPage.locator('#venue-detail[open]').waitFor();
  }
  await ready(linksPage, `${mapPath}?region=china`);
  const locationLink = linksPage.locator('[data-locate="back-to-sea"]');
  await locationLink.focus(); await linksPage.keyboard.press('Enter');
  assert.equal(await linksPage.locator('#venue-detail').evaluate(node => node.open), false);
  await linksPage.waitForFunction(mapPointIsVisible, '[data-marker-venue="back-to-sea"].selected');
  await linksPage.locator('.tab-bar [data-view="list"]').click();
  const cardLink = linksPage.locator('[data-open="back-to-sea"]');
  assert.equal(new URL(await cardLink.getAttribute('href'), linksPage.url()).pathname, '/zh/rapid-surf-map/venues/back-to-sea/');
  await cardLink.focus(); await linksPage.keyboard.press('Enter');
  await linksPage.locator('#venue-detail[open]').waitFor();
  assert.equal(new URL(linksPage.url()).pathname, mapPath, 'the separate More info action opens the modal');
  await linksPage.keyboard.press('Escape');
  await linksPage.waitForURL((url) => !url.hash);
  const popupPromise = detailLinks.waitForEvent('page');
  await cardLink.click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
  const popup = await popupPromise;
  await popup.waitForURL((url) => url.pathname === '/zh/rapid-surf-map/venues/back-to-sea/');
  assert.ok(await popup.locator('main h1').isVisible());
  assert.equal(await linksPage.locator('#venue-detail').evaluate((node) => node.open), false, 'modified activation follows the real link without opening the modal');
  await popup.close(); await detailLinks.close();
  console.log('PASS real card URLs, keyboard modal/detail navigation, explicit map return deep links, and modified-click venue tabs');

  for (const width of [390, 1440]) {
    const plainDetails = await newContext({ javaScriptEnabled: false, viewport: { width, height: 900 } });
    const detailPage = await plainDetails.newPage();
    const providerRequests = [];
    detailPage.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith('/api/maps/') || /provider-(?:baidu|amap|osm)\.js$/.test(url.pathname)) providerRequests.push(url.pathname);
    });
    assert.equal(staticVenuePages.length, 46);
    for (const spec of staticVenuePages) {
      const response = await detailPage.goto(new URL(spec.path, base).href, { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200, spec.path);
      assert.ok(await detailPage.locator('main h1').isVisible(), spec.path);
      assert.equal(await detailPage.locator('link[rel="canonical"]').getAttribute('href'), `https://deepsurf.app${spec.path}`);
      assert.equal(await detailPage.locator('main').evaluate((node) => node.textContent.trim().length > 100), true, spec.path);
      assert.ok(await detailPage.locator(`a[href="https://deepsurf.app${spec.map}"]`).count(), `${spec.path}: explicit map/hash link works without scripts`);
      await noOverflow(detailPage);
    }
    const first = staticVenuePages[0];
    await detailPage.goto(new URL(`${mapPath}?region=china`, base).href, { waitUntil: 'domcontentloaded' });
    await detailPage.locator(`[data-locate="${first.id}"]`).focus(); await detailPage.keyboard.press('Enter');
    await detailPage.waitForURL((url) => url.pathname === first.path);
    assert.ok(await detailPage.locator('main h1').isVisible());
    assert.deepEqual(providerRequests, [], 'static venue pages need neither SDK nor map bootstrap API');
    await plainDetails.close();
  }
  console.log('PASS all 46 original-HTML venue pages without JavaScript at mobile and desktop widths, crawlable card activation and no map SDK/API use');

  const plain = await newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const plainPage = await plain.newPage();
  for (const [path, total] of [[mapPath, 11], ...regionalMaps.map(region => [region.path, region.count])]) {
    await plainPage.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
    assert.equal(await plainPage.locator('.venue-card:visible').count(), total);
    assert.equal(await plainPage.locator('.static-details').count(), total);
    await plainPage.locator('.static-details summary').first().click();
    assert.ok(await plainPage.locator('.static-details[open] p').first().isVisible());
    await readMapGuide(plainPage);
    await noOverflow(plainPage);
  }
  await plain.close();
  for (const path of ['/content/venues.json', '/content/venues-europe.json', '/content/venues-north-america.json', '/content/venue-directory-details.json',
    '/docs/venue-sources.md', '/tests/venues.test.mjs', '/scripts/render-venues.mjs', '/scripts/venue-pages.mjs', '/scripts/render-map-social.mjs', '/design/rapid-surf-map-social.svg']) {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 404, `private source must not publish: ${path}`);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(unexpectedRequests, [], 'the browser suite must not call real map providers');
  console.log('PASS 320px layout, Chinese no-JavaScript reading, public output boundary, no JavaScript exceptions or live provider requests');
} finally {
  await browser.close();
  if (server) await new Promise((done) => server.close(done));
}
