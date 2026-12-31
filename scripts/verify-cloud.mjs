// Real screens and shared save adapter. All network requests are intercepted in fresh contexts.
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { launchBrowser, preview } from './preview.mjs';

const game = 'https://screw-sort.pardev.net';
const service = 'https://rtdb.pardev.net';
const key = 'par-shape-2d.checkpoint.v1';
const browser = await launchBrowser();
const remote = new Map();
const errors = [];
let writes = 0;

async function device(level, mobile = false, userId = 'player-a') {
  const user = { userId, email: userId + '@example.test' };
  const client = { user, signedIn: false, denied: false, offline: false, requests: 0, chooser: 0 };
  const external = async (route, url) => {
    const request = route.request();
    const respond = (body, status = 200) => route.fulfill({
      status, json: body,
      headers: {
        'Access-Control-Allow-Origin': game, 'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, GET',
      },
    });
    if (url.origin === 'https://accounts.google.com') {
      assert.equal(url.searchParams.get('prompt'), 'select_account');
      client.chooser++;
      await route.fulfill({ contentType: 'text/html', body: '<title>Test chooser</title>' });
      return;
    }
    assert.equal(url.origin, service);
    client.requests++;
    if (request.method() === 'OPTIONS') return respond({});
    if (client.offline) return route.abort('internetdisconnected');
    if (url.pathname === '/auth/google/begin') {
      assert.equal(url.searchParams.get('origin'), game);
      assert.equal(url.searchParams.get('mode'), 'cookie');
      return respond({ authorizeUrl: 'https://accounts.google.com/mock', state: 'test' });
    }
    if (url.pathname === '/auth/state') {
      client.signedIn = true;
      return respond({ status: 'complete', user: client.user });
    }
    if (url.pathname === '/auth/logout') {
      client.signedIn = false;
      return respond({ ok: true });
    }
    if (!client.signedIn) return respond({}, 401);
    if (url.pathname === '/auth/me') return respond({ user: client.user });
    const body = request.postDataJSON();
    assert.equal(body.db, 'par_shape_2d');
    if (client.denied) return respond({}, 403);
    const id = client.user.userId;
    const current = remote.get(id);
    if (url.pathname === '/api/query') {
      assert.deepEqual(body.query.eq, [id, 'par-shape-2d']);
      return respond({ result: current ?? null });
    }
    assert.equal(url.pathname, '/api/mutate');
    const steps = body.txn.steps;
    const op = steps.at(-1);
    if (current) {
      assert.equal(steps[0].op, 'expectFields');
      assert.equal(op.id, current._id);
      if (steps[0].expected.find(e => e.path[0] === 'revision').value !== current.revision) return respond({}, 409);
    } else assert.equal(op.op, 'insert');
    if (op.op === 'delete') {
      remote.delete(id);
      writes++;
      return respond({ results: [null, null] });
    }
    assert.equal(op.doc.userId, id);
    assert.equal(op.doc.game, 'par-shape-2d');
    assert.equal(op.doc.revision, (current?.revision ?? 0) + 1);
    assert(!op.doc.payload.includes('@'));
    const row = { ...op.doc, _id: id + '-slot' };
    remote.set(id, row);
    writes++;
    return respond({ results: [{ id: row._id }] });
  };

  const page = await preview(browser, { origin: game, external, options: mobile ? devices['iPhone 13'] : {} });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (/Content Security Policy|frame-ancestors/.test(msg.text())) errors.push(msg.text());
  });
  await page.addInitScript(({ key, level }) => {
    if (window.top === window && location.origin === 'https://screw-sort.pardev.net' && !localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ level, totalScore: level * 100 }));
    }
  }, { key, level });
  await page.goto(game + '/');
  const button = name => page.getByRole('button', { name, exact: true });
  const click = name => button(name).click();
  const ready = () => page.getByText(/Linked to Google/).waitFor();
  const progress = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  await button('Open cloud saves').waitFor();
  assert.equal(client.requests, 0);
  await click('Open cloud saves');
  assert.equal(client.requests, 0);
  await click('Sign in with Google');
  await button('Use this device').waitFor();
  return { page, client, click, ready, button, progress };
}

try {
  const a = await device(2);
  assert.equal(writes, 0);
  await a.click('Use this device');
  await a.click('Confirm');
  await a.ready();
  assert.equal(writes, 1);
  assert.equal(JSON.parse(remote.get('player-a').payload).value.level, 2);

  const b = await device(4, true);
  await b.click('Load cloud save');
  await b.click('Confirm');
  await b.ready();
  assert.equal((await b.progress()).level, 2);
  assert.equal(await b.page.evaluate(key => JSON.parse(localStorage.getItem(key + '.recovery')).level, key), 4);
  assert.equal(writes, 1);
  await b.click('Load cloud save');
  await b.click('Cancel review');
  assert.equal(writes, 1);
  await b.click('Load cloud save');
  await b.page.getByText(/Review the cloud copy/).waitFor();
  const row = remote.get('player-a');
  const file = JSON.parse(row.payload);
  file.value = { level: 6, totalScore: 600 };
  remote.set('player-a', { ...row, payload: JSON.stringify(file), revision: row.revision + 1 });
  await b.click('Load cloud save');
  await b.click('Confirm');
  await b.button('Review again').waitFor();
  assert.equal((await b.progress()).level, 2);
  assert.equal(writes, 1);
  await b.click('Review again');
  await b.page.getByText(/Review the cloud copy/).waitFor();
  await b.click('Load cloud save');
  await b.click('Confirm');
  await b.ready();
  assert.equal((await b.progress()).level, 6);
  await b.page.reload();
  await b.button('Play level 6').waitFor();
  await b.click('Open cloud saves');
  await b.ready();
  b.client.offline = true;
  await b.click('Sync now');
  await b.page.getByText(/Couldn’t connect/).waitFor();
  b.client.offline = false;
  await b.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await b.ready();
  await b.click('Sign out');
  await b.click('Confirm');
  await b.button('Sign in with Google').waitFor();
  assert(remote.has('player-a'));
  assert.equal((await b.progress()).level, 6);

  b.client.denied = true;
  b.client.user = { userId: 'unverified', email: 'unverified@example.test' };
  await b.click('Sign in with Google');
  await b.button('Switch Google account').waitFor();
  await b.page.getByText('unverified@example.test').waitFor();
  b.client.user = { userId: 'player-b', email: 'player-b@example.test' };
  b.client.denied = false;
  await b.click('Switch Google account');
  await b.button('Use this device').waitFor();
  assert.equal(writes, 1);
  assert.equal(await b.button('Load cloud save').count(), 0);
  await b.click('Use this device');
  await b.click('Confirm');
  await b.ready();
  assert.equal(remote.size, 2);
  await b.click('Delete cloud save');
  await b.click('Cancel');
  assert(remote.has('player-b'));
  await b.click('Delete cloud save');
  await b.click('Delete and sign out');
  await b.button('Sign in with Google').waitFor();
  assert(!remote.has('player-b') && remote.has('player-a'));
  assert.equal((await b.progress()).level, 6);
  assert(a.client.chooser > 0 && b.client.chooser > 0);
  // A completed level must persist even if the tab closes during the celebration.
  await b.click('Close cloud saves');
  await b.click('Play level 6');
  await b.page.waitForFunction(() => JSON.parse(window.render_game_to_text()).screws.length > 0);
  await b.page.keyboard.press('d');
  await b.page.keyboard.press('c');
  await b.page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).level === 7, key);
  await b.page.reload();
  await b.button('Play level 7').waitFor();
  assert.equal((await b.progress()).totalScore, 600);
  assert.equal(writes, 3);
  // Device A still has the older baseline. Pull the changed revision, then earn a checkpoint.
  await a.click('Sync now');
  await a.ready();
  assert.equal((await a.progress()).level, 6);
  await a.click('Close cloud saves');
  await a.click('Play level 6');
  await a.page.waitForFunction(() => JSON.parse(window.render_game_to_text()).screws.length > 0);
  await a.page.keyboard.press('d');
  const recorded = a.page.waitForResponse(response => response.url() === service + '/api/mutate');
  await a.page.keyboard.press('c');
  await recorded;
  const uploaded = JSON.parse(remote.get('player-a').payload);
  assert.deepEqual(uploaded.value, { level: 7, totalScore: 600 });
  assert.equal(uploaded.history[0].value.level, 6);
  await a.page.reload();
  await a.button('Play level 7').waitFor();
  await a.click('Open cloud saves');
  await a.ready();
  await a.page.getByText('Save history', { exact: true }).click();
  await a.page.getByRole('button', { name: /^Level 6/ }).click();
  await a.click('Confirm');
  await a.ready();
  assert.equal((await a.progress()).level, 6);
  assert.equal(JSON.parse(remote.get('player-a').payload).value.level, 6);
  const last = await device(1000, false, 'finisher');
  await last.click('Use this device');
  await last.click('Confirm');
  await last.ready();
  await last.click('Close cloud saves');
  await last.click('Play level 1000');
  await last.page.waitForFunction(() => JSON.parse(window.render_game_to_text()).screws.length > 0);
  await last.page.keyboard.press('d');
  const finalWrite = last.page.waitForResponse(response => response.url() === service + '/api/mutate');
  await last.page.keyboard.press('c');
  await finalWrite;
  const finished = { level: 1000, totalScore: 100000, completed: true };
  assert.deepEqual(await last.progress(), finished);
  assert.deepEqual(JSON.parse(remote.get('finisher').payload).value, finished);
  await last.button('Replay final level').waitFor();
  await last.page.keyboard.press('Enter');
  await last.page.waitForFunction(() => {
    const state = JSON.parse(window.render_game_to_text());
    return state.currentLevel === 1000 && !state.levelComplete && !state.levelWon && state.screws.length;
  });
  await last.page.reload();
  await last.button('Replay final level').waitFor();
  assert.deepEqual(await last.progress(), finished);
  console.log('Final checkpoint sync, replay and reload passed.');
  assert.deepEqual(errors, []);
  console.log('Two devices, account isolation, opt-in, preview, stale restore, offline retry, sign-out and deletion passed.');
} finally {
  await browser.close();
}
