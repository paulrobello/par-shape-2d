// Rebuild into a fresh staging directory. The source archive is never served or modified.
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Usage: node scripts/prepare-audio.mjs SOURCE_DIRECTORY NEW_STAGING_DIRECTORY');
const stage = resolve(output);
mkdirSync(stage);
const masters = join(stage, 'masters');
const audio = join(stage, 'audio');
mkdirSync(masters);
mkdirSync(audio);

function command(bin, args) {
  const result = spawnSync(bin, args, { maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw result.error ?? Error(result.stderr.toString());
  return result;
}
const ff = (...args) => command('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', ...args]);
const digest = data => createHash('sha256').update(data).digest('hex');

function inspect(dir, file) {
  const path = join(dir, file);
  const { codec_name: codec, sample_rate, channels, duration } = JSON.parse(command('ffprobe',
    ['-v', 'error', '-select_streams', 'a:0', '-show_streams', '-of', 'json', path]).stdout).streams[0];
  const pcm = ff('-i', path, '-f', 'f32le', '-').stdout;
  assert(pcm.length && Number(duration) > 0, file);
  const samples = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  assert(Number.isFinite(peak) && peak > 0, file);
  return { file, codec, rate: Number(sample_rate), channels, duration: Number(duration), bytes: statSync(path).size,
    sha256: digest(readFileSync(path)), pcmSha256: digest(pcm), peakDb: +((20 * Math.log10(peak)).toFixed(2)) };
}

// The 40-bar passage ends before the breakdown. Tail and pickup overlap once.
const song = 'Little Brass Workshop.wav';
const cut = join(masters, 'cut.wav');
ff('-i', join(input, song), '-filter_complex', [
  '[0:a]asplit=3[a][b][c]',
  '[a]atrim=start=1.19:end=88.8,asetpts=PTS-STARTPTS[body]',
  '[b]atrim=start=88.8:end=89.135,asetpts=PTS-STARTPTS[tail]',
  '[c]atrim=start=0.855:end=1.19,asetpts=PTS-STARTPTS[head]',
  '[tail][head]acrossfade=d=0.335:c1=qsin:c2=qsin[wrap]',
  '[body][wrap]concat=n=2:v=0:a=1',
].join(';'), '-c:a', 'pcm_f32le', cut);
// A quiet tempo-synced tail carries the short rests. Use the second pass to include
// the previous bar's reflections at the loop point.
ff('-stream_loop', '1', '-i', cut, '-af',
  'aecho=1:0.61:137|275|411|550:0.16|0.13|0.085|0.08,atrim=start=87.945:end=175.89,asetpts=PTS-STARTPTS',
  '-c:a', 'pcm_f32le', join(masters, 'workshop.wav'));
ff('-i', join(masters, 'workshop.wav'), '-ar', '48000', '-codec:a', 'libmp3lame', '-b:a', '128k', join(audio, 'workshop.mp3'));

const effects = {
  release: ['atrim=start=0.012:end=0.242,asetrate=40000,aresample=44100,lowpass=f=5600', -12],
  land: ['atrim=end=0.09,asetrate=35000,aresample=44100', -10],
  blocked: ['atrim=end=0.36,highpass=f=100', -13],
  tray: ['atrim=start=0.595:end=0.886,lowpass=f=5600', -10],
  win: ['atrim=end=0.83,asplit=3[a][b][c];[a]asetrate=33075,aresample=44100[u];[b]adelay=115[v];[c]asetrate=55125,aresample=44100,adelay=230[w];[u][v][w]amix=inputs=3:normalize=0', -10],
  loss: ['atrim=start=0.532:end=0.944,asetrate=30000,aresample=44100,lowpass=f=850,lowpass=f=950,volume=-17dB', -12],
};
const assets = [];
for (const [cue, [filter, target]] of Object.entries(effects)) {
  const source = inspect(input, cue + '.mp3');
  const name = cue + '.wav';
  const mono = 'pan=mono|c0=0.5*c0+0.5*c1,';
  const inputs = ['-i', join(input, source.file)];
  let chain = '[0:a]' + mono + filter;
  if (cue === 'tray') {
    inputs.push('-i', join(input, 'win.mp3'));
    chain += ',asetpts=PTS-STARTPTS[hit];[1:a]' + mono +
      'atrim=end=0.56,asetrate=50000,aresample=44100,adelay=184,volume=5dB[ring];[hit][ring]amix=inputs=2:normalize=0';
  } else if (cue === 'loss') {
    inputs.push('-i', join(input, 'blocked.mp3'));
    chain += ',asetpts=PTS-STARTPTS[air];[1:a]' + mono +
      'atrim=end=0.32,volume=22dB,asplit=2[high][low];[high]asetrate=53000,aresample=44100[knock];' +
      '[low]asetrate=30000,aresample=44100,adelay=165[thud];[knock][thud][air]amix=inputs=3:normalize=0';
  }
  const processCue = chain +
    ',asetpts=PTS-STARTPTS,afade=t=in:d=0.001,areverse,afade=t=in:d=0.015,areverse';
  ff(...inputs, '-filter_complex', processCue, '-c:a', 'pcm_f32le', join(masters, name));
  const master = inspect(masters, name);
  ff('-i', join(masters, name), '-af', 'volume=' + (target - master.peakDb) + 'dB', '-c:a', 'pcm_s16le', join(audio, name));
  const runtime = inspect(audio, name);
  assert(runtime.peakDb <= -9 && runtime.peakDb >= -15 && runtime.duration <= 1.7 && runtime.bytes < 160000);
  assert(runtime.channels === 1 && runtime.rate === 44100);
  assets.push({ source, master, runtime });
}
const runtime = inspect(audio, 'workshop.mp3');
assert(runtime.channels === 2 && runtime.rate === 48000 && runtime.bytes < 2097152 && runtime.duration === 87.945);
assets.push({ source: inspect(input, song), master: inspect(masters, 'workshop.wav'), runtime });
for (const { runtime: track } of assets) {
  // Extend short impulses with silence to fill one EBU measurement block.
  const stats = command('ffmpeg', ['-hide_banner', '-i', join(audio, track.file),
    '-af', 'apad=whole_dur=0.4,loudnorm=print_format=json', '-f', 'null', '-']).stderr.toString();
  const measurement = JSON.parse(stats.slice(stats.lastIndexOf('{'), stats.lastIndexOf('}') + 1));
  track.lufs = Number(measurement.input_i);
  track.truePeakDb = Number(measurement.input_tp);
  assert(Number.isFinite(track.lufs) && track.truePeakDb <= -3, track.file);
}
assert(Math.abs(runtime.lufs + 19) <= 1);
const encoder = command('ffmpeg', ['-version']).stdout.toString().split('\n')[0].split(' Copyright')[0];
writeFileSync(join(stage, 'manifest.json'), JSON.stringify({ encoder, assets }, null, 2) + '\n');
console.table(assets.map(({runtime: {file, duration, bytes, peakDb, lufs, truePeakDb}}) =>
  ({file, duration, bytes, peakDb, lufs, truePeakDb})));
