import assert from 'node:assert/strict';
import { launchBrowser, preview } from './preview.mjs';

const origin = 'https://screw-sort.pardev.net';
const checkpointKey = 'par-shape-2d.checkpoint.v1';
const levels = [1, 2, 3, 4, 9, 10, 11, 20, 21, 30, 40, 41, 45, 46, 49, 50, 75, 76, 100, 200, 999, 1000];
const layouts = [
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
  { name: 'touch', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

function band(level) {
  if (level <= 3) return [30, 50];
  if (level <= 10) return [55, 80];
  if (level <= 20) return [80, 110];
  if (level <= 40) return [105, 140];
  if (level <= 75) return [130, 165];
  return [150, 200];
}

function board(page) {
  return page.evaluate(() => JSON.parse(window.render_game_to_text()));
}

const browser = await launchBrowser();
const errors = [];
try {
  for (const level of levels) {
    const [minimum, maximum] = band(level);
    for (const layout of layouts) {
      const { name, ...contextOptions } = layout;
      const page = await preview(browser, { origin, options: contextOptions });
      page.on('pageerror', error => errors.push(`${layout.name} L${level} pageerror: ${error.message}`));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(`${layout.name} L${level} console: ${message.text()}`);
      });
      await page.addInitScript(({ key, currentLevel }) => {
        localStorage.setItem(key, JSON.stringify({ level: currentLevel, totalScore: 0 }));
      }, { key: checkpointKey, currentLevel: level });
      await page.goto(origin);
      const play = page.getByRole('button', { name: level === 1 ? 'Play' : `Play level ${level}`, exact: true });
      await play.click();
      await page.waitForFunction(expected => {
        if (typeof window.render_game_to_text !== 'function') return false;
        const state = JSON.parse(window.render_game_to_text());
        return state.currentLevel === expected && state.progressData?.totalScrews > 0;
      }, level);

      const initial = await board(page);
      const counts = initial.screws.reduce((result, screw) => {
        if (screw.blocked) return result;
        result[screw.color] = (result[screw.color] ?? 0) + 1;
        return result;
      }, {});
      const matchingTrays = initial.trays.filter(tray => (counts[tray.color] ?? 0) >= 3).length;
      const matchingScrews = initial.screws.filter(screw => !screw.blocked && initial.trays.some(tray => tray.color === screw.color)).length;
      const total = initial.progressData.totalScrews;
      assert(total >= minimum && total <= maximum,
        `L${level} ${layout.name}: total ${total} outside ${minimum}-${maximum}`);
      assert(matchingScrews > 0, `L${level} ${layout.name}: no exposed matching screw`);
      if (level <= 3) assert(matchingTrays >= 2, `L${level} ${layout.name}: fewer than two full opening trays`);

      if (level === 10) assert.equal(matchingTrays, 1, 'First challenge should offer one immediate tray');
      if (level === 11) assert(matchingTrays >= 3, 'First recovery should offer at least three immediate trays');
      const palette = level <= 3 ? 5 : level <= 10 ? 6 : level <= 20 ? 7 : level <= 40 ? 8 : 9;
      assert(new Set(initial.screws.map(screw => screw.color)).size <= palette);
      await page.keyboard.press('r');
      await page.waitForFunction(expected => JSON.parse(window.render_game_to_text()).progressData?.totalScrews === expected,
        total);
      const restarted = await board(page);
      assert.equal(restarted.progressData.totalScrews, total, `L${level} ${layout.name}: restart count changed`);
      assert.deepEqual(restarted.trays.map(tray => tray.color), initial.trays.map(tray => tray.color),
        `L${level} ${layout.name}: restart tray colors changed`);
      console.log(JSON.stringify({ level, layout: layout.name, total, matchingTrays, matchingScrews }));
      await page.context().close();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
