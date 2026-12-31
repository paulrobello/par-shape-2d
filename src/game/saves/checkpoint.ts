export interface Checkpoint {
  level: number;
  totalScore: number;
}

export const INITIAL: Checkpoint = { level: 1, totalScore: 0 };
export const CHECKPOINT_KEY = 'par-shape-2d.checkpoint.v1';
export const RECOVERY_KEY = CHECKPOINT_KEY + '.recovery';
const LEGACY_KEY = 'par-shape-2d-save';

export function isCheckpoint(value: unknown): value is Checkpoint {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (!('level' in value) || !('totalScore' in value) || Object.keys(value).length !== 2) return false;
  // Level controls the number of layers allocated before play starts.
  return typeof value.level === 'number' && Number.isSafeInteger(value.level) &&
    value.level >= 1 && value.level <= 1000 &&
    typeof value.totalScore === 'number' && Number.isSafeInteger(value.totalScore) && value.totalScore >= 0;
}

export function decodeCheckpoint(raw: string): Checkpoint {
  const value = JSON.parse(raw);
  if (isCheckpoint(value)) return { level: value.level, totalScore: value.totalScore };
  // Legacy debug exports have no playable layer bodies. Carry over only banked progress.
  const game = value?.gameState ?? value?.state;
  if (game && typeof game.currentLevel === 'number') {
    const checkpoint = {
      level: game.currentLevel + (game.levelComplete === true ? 1 : 0),
      totalScore: game.totalScore,
    };
    if (isCheckpoint(checkpoint)) return checkpoint;
  }
  throw new Error('Invalid game checkpoint');
}

export function readCheckpoint(storage: Pick<Storage, 'getItem'>): Checkpoint {
  const raw = storage.getItem(CHECKPOINT_KEY) ?? storage.getItem(LEGACY_KEY);
  return raw === null ? INITIAL : decodeCheckpoint(raw);
}

export function writeCheckpoint(storage: Pick<Storage, 'setItem' | 'getItem'>, value: Checkpoint, recover = false): void {
  if (!isCheckpoint(value)) throw new Error('Invalid checkpoint');
  if (recover) storage.setItem(RECOVERY_KEY, JSON.stringify(readCheckpoint(storage)));
  storage.setItem(CHECKPOINT_KEY, JSON.stringify(value));
}
