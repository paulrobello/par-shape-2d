import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launchBrowser, preview } from './preview.mjs';

const browser = await launchBrowser();
try {
  const page = await preview(browser, { options: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } });
  const errors = [];
  page.on('requestfailed', request => errors.push([request.resourceType(), request.url(), request.failure()?.errorText]));
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const button = name => page.getByRole('button', { name, exact: true });
  const host = 'https://preview.invalid';
  const production = 'https://screw-sort.pardev.net';
  for (const route of ['/', '/editor/']) {
    const editor = route !== '/';
    const response = await page.goto(host + route);
    assert.equal(response.status(), 200);
    await response.finished();
    await page.waitForLoadState('networkidle');
    const metadata = key => page.locator('meta[name="' + key + '"],meta[property="' + key + '"]').getAttribute('content');
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), production + route);
    assert.equal(await metadata('og:url'), production + route);
    const image = production + (editor ? '/og-editor.png' : '/og-image.png');
    assert.equal(await metadata('og:image'), image);
    assert.equal(await metadata('twitter:image'), image);
    assert.equal(await metadata('twitter:card'), 'summary_large_image');
    assert.equal(await metadata('og:image:width'), '1200');
    assert.equal(await metadata('og:image:height'), '630');
    assert.equal(await metadata('theme-color'), '#0b1525');
    const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    assert.equal(schema['@type'], editor ? 'WebApplication' : 'VideoGame');
    assert.equal(schema.image, image);
    assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'), '/manifest.webmanifest');
    assert.equal(await page.locator('link[rel=apple-touch-icon]').getAttribute('href'), '/icons/apple-touch-icon.png');
    const policy = await page.locator('meta[http-equiv=Content-Security-Policy]').getAttribute('content');
    assert(!policy.includes('frame-ancestors') && !policy.includes('unsafe-eval'));
    if (editor) await button('Circle').waitFor();
    else await button('Play').waitFor();
    console.log(route, await page.title(), 'metadata OK');
  }
  const manifest = await page.evaluate(() => fetch('/manifest.webmanifest').then(r => r.json()));
  const version = await page.evaluate(() => fetch('/version.json').then(r => r.json()));
  assert.match(version.id, /^[a-f0-9]{7,64}$/);
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.icons.find(icon => icon.purpose === 'maskable').sizes, '512x512');
  for (const name of ['favicon.ico', 'favicon.svg', 'favicon-96x96.png', 'icons/apple-touch-icon.png',
    ...manifest.icons.map(icon => icon.src.slice(1)), 'og-image.png', 'og-editor.png', 'robots.txt', 'sitemap.xml']) {
    console.log("Checking",name);
    // Chromium handles a bare /favicon.ico specially and can bypass request interception.
    const result = await page.evaluate(async name => {
      const response = await fetch('/' + name + '?asset-check');
      return [response.status, (await response.arrayBuffer()).byteLength];
    }, name);
    const bytes = await readFile(new URL('../out/' + name, import.meta.url));
    assert.deepEqual(result, [200, bytes.length]);
    if (name.startsWith('og-')) {
      assert(bytes.length < 600000);
      assert.equal(bytes.readUInt32BE(16), 1200);
      assert.equal(bytes.readUInt32BE(20), 630);
    }
  }
  await page.goto(host + '/?installprompt');
  await button('Not now').click();
  await page.reload({ waitUntil: 'networkidle' });
  await button('Install app').click();
  await button('Done').click();
  await page.goto(host + '/editor/?version-poll=1', { waitUntil: 'networkidle' });
  await button('Circle').waitFor();
  const board = page.locator('canvas');
  await board.click({ position: { x: 140, y: 190 } });
  await board.click({ position: { x: 240, y: 190 } });
  await page.locator('[data-dirty=true]').waitFor();
  const current = page.url();
  await page.route('**/version.json*', route => route.fulfill({ json: { id: 'f00df00d' } }));
  await button('Reload anyway').waitFor();
  assert.equal(page.url(), current);
  await button('Later').click();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.launch-update').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Icons, manifest, share cards, install fallback and unsaved update prompt OK', version.id);
} finally {
  await browser.close();
}
