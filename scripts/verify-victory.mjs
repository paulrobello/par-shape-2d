import assert from 'node:assert/strict';
import { launchBrowser, preview } from './preview.mjs';

const browser = await launchBrowser();
const origin = 'https://screw-sort.pardev.net';
const errors = [];
const layouts = [
  { width: 1366, height: 900 },
  { width: 1000, height: 390 },
  { width: 320, height: 568, phone: true },
  { width: 390, height: 844, phone: true, reduced: true },
];

try {
  for (const { width, height, phone = false, reduced = false } of layouts) {
    const page = await preview(browser, {
      origin,
      options: {
        viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1,
        isMobile: phone, hasTouch: phone, reducedMotion: reduced ? 'reduce' : 'no-preference',
      },
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    const button = name => page.getByRole('button', { name, exact: true });
    await button('Play').click();
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).screws.length > 0);
    await page.keyboard.press('d');
    await page.keyboard.press('c');

    const medal = page.locator('.victory-art');
    await medal.waitFor();
    const original = await medal.elementHandle();
    const initial = await page.evaluate(() => ({
      animations: document.querySelector('.victory').getAnimations({ subtree: true }).length,
      locked: document.querySelector('.victory .play-actions').inert,
      save: JSON.parse(localStorage.getItem('par-shape-2d.checkpoint.v1')),
    }));
    assert.equal(initial.save.level, 2);
    if (reduced) {
      assert.equal(initial.animations, 0);
      assert.equal(initial.locked, false);
    } else {
      assert(initial.animations > 0 && initial.locked);
      await page.keyboard.press('Enter');
      assert.equal(await medal.count(), 1);
    }
    await button('Next level').waitFor();
    assert(await original.evaluate(node => node.isConnected));
    const fits = await page.locator('.victory').evaluate(sheet =>
      sheet.scrollWidth <= sheet.clientWidth + 1 && sheet.scrollHeight <= sheet.clientHeight + 1);
    assert(fits, `Result overflow at ${width} × ${height}`);
    if (phone) await button('Next level').tap();
    else await page.keyboard.press('Enter');
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).currentLevel === 2);
    assert.equal(await medal.count(), 0);
    console.log(`Level 2 reached at ${width} × ${height}, reduced motion ${reduced}`);
    await page.context().close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
