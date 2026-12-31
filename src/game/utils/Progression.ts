import type { ScrewColor, Vector2 } from '@/types/game';
import { SeededRandom } from './SeededRandom';

const palette: ScrewColor[] = ['blue', 'yellow', 'green', 'pink', 'orange', 'purple', 'lightBlue', 'red', 'brown'];

export interface LevelProfile {
  layers: number;
  colors: number;
  target: number;
  kind: 'intro' | 'standard' | 'challenge' | 'recovery';
}

export function levelProfile(level: number): LevelProfile {
  if (level <= 3) {
    return { layers: level === 1 ? 3 : 4, colors: 5, target: [33, 42, 48][level - 1], kind: 'intro' };
  }
  const step = (level - 1) % 10;
  const kind = step === 9 ? 'challenge' : level > 10 && step === 0 ? 'recovery' : 'standard';
  if (level <= 10) return { layers: level < 7 ? 5 : 6, colors: 6, target: [57, 60, 63, 66, 69, 72, 78][level - 4], kind };
  if (level <= 20) return { layers: step < 5 ? 7 : 8, colors: 7, target: 81 + 3 * step, kind };
  if (level <= 40) return { layers: level <= 30 ? 9 : 10, colors: 8, target: (level <= 30 ? 105 : 111) + 3 * step, kind };
  if (level <= 75) return { layers: level <= 50 ? 11 : 12, colors: 9, target: (level <= 50 ? 132 : 138) + 3 * step, kind };
  // Later decades repeat a bounded difficulty curve with a new layout for every level.
  const target = 150 + 3 * Math.round(step * 1.65);
  return { layers: 12 + Math.floor(step / 3), colors: 9, target, kind };
}

export interface PlannedScrew {
  position: Vector2;
  color: ScrewColor;
}

function shuffle<T>(items: T[], rng: SeededRandom): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Keep colors balanced in complete tray groups. Only mix within a limited depth of the stack. */
export function colorSequence(level: number, count: number): ScrewColor[] {
  const profile = levelProfile(level);
  const rng = new SeededRandom(level + 1000);
  const colors = shuffle(palette.slice(0, profile.colors), rng);
  const sequence: ScrewColor[] = [];
  for (let i = 0; i < count; i += 3) {
    const color = colors[(i / 3) % colors.length];
    sequence.push(color, color, color);
  }
  // Reserve one complete match and put each other starting color on the front layer.
  if (profile.kind === 'challenge') {
    for (const [to, from] of [[4, 6], [5, 9]]) {
      [sequence[to], sequence[from]] = [sequence[from], sequence[to]];
    }
  }
  const opening = { intro: 6, recovery: 9, standard: 3, challenge: 6 }[profile.kind];
  const spread = profile.kind === 'challenge' ? 21 : profile.kind === 'recovery' ? 9 : (profile.colors - 3) * 3;
  const result = sequence.slice(0, opening);
  for (let i = opening; i < count; i += spread) {
    result.push(...shuffle(sequence.slice(i, Math.min(count, i + spread)), rng));
  }
  return result.slice(0, count);
}

/** Allocate only legal positions, giving each plate an anchor before adding extra screws. */
export function planScrews(level: number, candidates: Vector2[][]): PlannedScrew[][] {
  const { target } = levelProfile(level);
  const counts = candidates.map(() => 1);
  const rng = new SeededRandom(level + 2000);
  let remaining = target - counts.length;
  const order = candidates.map((_, i) => i);
  while (remaining > 0) {
    const before = remaining;
    for (const i of shuffle(order, rng)) {
      if (counts[i] >= candidates[i].length) continue;
      counts[i]++;
      if (--remaining === 0) break;
    }
    if (remaining === before) break;
  }
  const colors = colorSequence(level, target - remaining);
  let cursor = 0;
  return candidates.map((positions, i) =>
    positions.slice(0, counts[i]).map(position => ({ position, color: colors[cursor++] })));
}
