import assert from 'node:assert/strict';
import { launchBrowser, preview } from './preview.mjs';

const origin = 'https://screw-sort.pardev.net';
const legacy = 'https://screws.pardev.net';
const key = 'par-shape-2d.checkpoint.v1';
const audio = 'par-shape-2d.audio-settings';
const browser = await launchBrowser();
try {
  for (const existing of [false, true]) {
    const page = await preview(browser, { origin });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({ origin, legacy, existing, key, audio }) => {
      if (location.origin === legacy) {
        localStorage.setItem(key, JSON.stringify({ level: 8, totalScore: 750 }));
        localStorage.setItem(audio, JSON.stringify({ music: 0.2, effects: 0.5, musicMuted: true, effectsMuted: false }));
      } else if (location.origin === origin && existing) {
        localStorage.setItem(key, JSON.stringify({ level: 15, totalScore: 3000 }));
      }
    }, { origin, legacy, existing, key, audio });
    await page.goto(origin);
    const label = existing ? 'Play level 15' : 'Play level 8';
    await page.getByRole('button', { name: label, exact: true }).waitFor();
    const checkpoint = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    assert.deepEqual(checkpoint, existing ? { level: 15, totalScore: 3000 } : { level: 8, totalScore: 750 });
    if (!existing) {
      await page.getByRole('button', { name: 'Sound settings' }).click();
      await page.getByRole('button', { name: 'Unmute music' }).waitFor();
      assert.equal(await page.getByRole('slider', { name: 'Music' }).inputValue(), '0.2');
    }
    assert.deepEqual(errors, []);
    await page.context().close();
  }
  console.log('Screw Sort imported the old checkpoint and audio settings and protected existing progress.');
} finally {
  await browser.close();
}
