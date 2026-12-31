import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { launchBrowser, preview } from './preview.mjs';

const { assets } = JSON.parse(await readFile(new URL('../docs/audio/manifest.json', import.meta.url)));
for (const { runtime: { file, sha256 } } of assets) {
  const bytes = await readFile(new URL('../out/audio/' + file, import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, file);
}

const origin = 'https://screw-sort.pardev.net';
const errors = [];
const browser = await launchBrowser();
const capture = process.env.AUDIO_CAPTURE_DIR;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const snap = async (page, name) => {
  if (capture) await page.screenshot({ path: capture + '/' + name + '.png', scale: 'css' });
};

async function game(options = {}) {
  const page = await preview(browser, { origin, options });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/Content Security Policy|frame-ancestors/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(({ tracks, record }) => {
    // Observe actual Web Audio nodes. Keep decoding, scheduling and the destination intact.
    window.played = [];
    window.decoded = {};
    window.music = 0;
    if (!window.AudioContext) return;
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const buffer = await decode.call(this, bytes);
      const track = tracks.find(t => Math.abs(buffer.duration - t.duration) < 0.001);
      if (!track) {
        window.decodeError = 'Unexpected duration ' + buffer.duration;
        throw new Error(window.decodeError);
      }
      const name = track.file.split('.')[0];
      window.decoded[name] = buffer;
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const name = Object.keys(window.decoded).find(key => window.decoded[key] === this.buffer);
      window.played.push({ name, offset: args[1] ?? 0 });
      if (this.loop) {
        window.music++;
        this.addEventListener('ended', () => { window.music--; });
      }
      return start.apply(this, args);
    };
    if (!record) return;
    const connect = GainNode.prototype.connect;
    GainNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        if (!window.capture) {
          window.capture = this.context.createMediaStreamDestination();
          const recorder = new MediaRecorder(window.capture.stream);
          window.stopCapture = () => new Promise(resolve => {
            recorder.ondataavailable = async event => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.readAsDataURL(event.data);
            };
            recorder.stop();
          });
          recorder.start();
        }
        connect.call(this, window.capture);
      }
      return connect.call(this, target, ...args);
    };
  }, { tracks: assets.map(a => a.runtime), record: Boolean(capture && !options.isMobile) });
  return page;
}

try {
  const desktop = await game({ viewport: { width: 1280, height: 840 } });
  const click = name => button(desktop, name).click();
  const waitSound = name => desktop.waitForFunction(cue => window.played.some(p => p.name === cue), name);
  const requests = [];
  desktop.on('request', request => { if (request.url().includes('/audio/')) requests.push(request.url()); });
  await desktop.goto(origin);
  await button(desktop, 'Play').waitFor();
  assert.deepEqual(requests, []);
  await desktop.keyboard.press('Enter');
  await desktop.waitForFunction(() => window.music === 1 && Object.keys(window.decoded).length === 7);
  const memory = await desktop.evaluate(() => Object.values(window.decoded).reduce((sum, b) => sum + 4 * b.length * b.numberOfChannels, 0));
  assert(memory < 37000000);
  console.log('Decoded buffer bytes', memory);
  await desktop.keyboard.press('ArrowRight');
  await desktop.keyboard.press('Enter');
  await waitSound('release');
  await waitSound('land');
  await click('Pause game');
  await desktop.waitForFunction(() => window.music === 0);
  await click('Sound settings');
  await snap(desktop, 'audio-desktop');
  await click('Preview sound');
  await waitSound('tray');
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => window.music === 0);
  await click('Resume');
  await desktop.waitForFunction(() => window.music === 1);
  assert(await desktop.evaluate(() => window.played.at(-1).offset > 0));
  await desktop.keyboard.press('d');
  await desktop.keyboard.press('g');
  await waitSound('loss');
  await click('Try again');
  await desktop.waitForFunction(() => window.music === 1);
  await desktop.keyboard.press('c');
  await waitSound('win');
  await desktop.waitForFunction(() => window.music === 0);
  assert.equal(requests.length, 7);
  console.log('Desktop', await desktop.evaluate(() => window.played));
  if (capture) {
    await desktop.waitForTimeout(1400);
    await writeFile(capture + '/mix.webm', Buffer.from(await desktop.evaluate(() => window.stopCapture()), 'base64'));
  }
  const wraps = await desktop.evaluate(async () => {
    const music = window.decoded.workshop;
    const offline = new OfflineAudioContext(music.numberOfChannels, music.length * 3 + 512, music.sampleRate);
    const loop = offline.createBufferSource();
    loop.buffer = music;
    loop.loop = true;
    loop.connect(offline.destination);
    loop.start();
    const output = await offline.startRendering();
    let jump = 0;
    let drift = 0;
    for (let channel = 0; channel < output.numberOfChannels; channel++) {
      const pcm = output.getChannelData(channel);
      for (let repeat = 1; repeat <= 3; repeat++) {
        const i = repeat * music.length;
        jump = Math.max(jump, Math.abs(pcm[i] - pcm[i - 1]));
        for (let j = 0; j < 512; j++) drift = Math.max(drift, Math.abs(pcm[i + j] - pcm[j]));
      }
    }
    return { jump, drift };
  });
  assert(wraps.jump < 0.02 && wraps.drift < 0.0001);
  console.log('Three music loops', wraps);
  await desktop.context().close();

  const phone = await game({ isMobile: true, hasTouch: true, viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 });
  const tap = name => button(phone, name).tap();
  let loads = 0;
  phone.on('request', request => { if (request.url().includes('/audio/')) loads++; });
  await phone.goto(origin);
  await button(phone, 'Play').waitFor();
  await snap(phone, 'audio-title');
  await tap('Sound settings');
  const volume = phone.getByRole('slider', { name: 'Music' });
  await volume.press('ArrowRight');
  assert.equal(await volume.inputValue(), '0.41');
  await tap('Mute music');
  await tap('Mute effects');
  assert(await button(phone, 'Preview sound').isDisabled());
  await tap('Close sound settings');
  await phone.reload();
  await tap('Play');
  await tap('Pause game');
  assert.equal(loads, 0);
  await tap('Sound settings');
  assert.equal(await volume.inputValue(), '0.41');
  await tap('Unmute effects');
  await snap(phone, 'audio-mobile');
  await tap('Close sound settings');
  await tap('Resume');
  await phone.waitForFunction(() => Object.keys(window.decoded).length === 6);
  assert.equal(loads, 6);
  assert.equal(await phone.evaluate(() => window.music), 0);
  await tap('Pause game');
  await tap('Sound settings');
  await tap('Unmute music');
  await tap('Close sound settings');
  await tap('Restart level');
  await phone.waitForFunction(() => window.music === 1);
  assert.equal(loads, 7);
  await phone.route('**/audio/workshop.mp3', route => route.fulfill({ status: 200, body: 'corrupt' }));
  await phone.route('**/audio/release.wav', route => route.fulfill({ status: 404 }));
  await phone.reload();
  await tap('Play');
  await phone.waitForFunction(() => Object.keys(window.decoded).length === 5);
  await tap('Pause game');
  assert.equal(await phone.evaluate(() => window.music), 0);
  await phone.unroute('**/audio/workshop.mp3');
  await phone.unroute('**/audio/release.wav');
  await tap('Resume');
  await phone.waitForFunction(() => window.music === 1 && Object.keys(window.decoded).length === 7);
  await phone.addInitScript(() => { window.AudioContext = undefined; });
  await phone.reload();
  await tap('Play');
  await tap('Pause game');
  const previous = loads;
  await phone.goto(origin + '/editor/');
  await button(phone, 'Circle').waitFor();
  assert.equal(loads, previous);
  assert.deepEqual(errors, []);
  console.log('Mute persistence, unmute, retry, corrupt audio, missing file and quiet editor passed');
} finally {
  await browser.close();
}
