export interface Checkpoint {
  level: number;
  totalScore: number;
  completed?: true;
}

export const INITIAL: Checkpoint = { level: 1, totalScore: 0 };
export const MAX_LEVEL = 1000;
export const CHECKPOINT_KEY = 'par-shape-2d.checkpoint.v1';
export const RECOVERY_KEY = CHECKPOINT_KEY + '.recovery';
const LEGACY_KEY = 'par-shape-2d-save';

export function isCheckpoint(value: unknown): value is Checkpoint {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (!('level' in value) || !('totalScore' in value) || Object.keys(value).some(key => !['level', 'totalScore', 'completed'].includes(key))) return false;
  // Level controls the number of layers allocated before play starts.
  return typeof value.level === 'number' && Number.isSafeInteger(value.level) &&
    value.level >= 1 && value.level <= MAX_LEVEL &&
    typeof value.totalScore === 'number' && Number.isSafeInteger(value.totalScore) && value.totalScore >= 0 &&
    (!('completed' in value) || (value.completed === true && value.level === MAX_LEVEL));
}

export function decodeCheckpoint(raw: string): Checkpoint {
  const value = JSON.parse(raw);
  if (isCheckpoint(value)) return value;
  // Legacy debug exports have no playable layer bodies. Carry over only banked progress.
  const game = value?.gameState ?? value?.state;
  if (game && typeof game.currentLevel === 'number') {
    const completed = game.currentLevel === MAX_LEVEL && game.levelComplete === true;
    const checkpoint = {
      level: completed ? MAX_LEVEL : game.currentLevel + (game.levelComplete === true ? 1 : 0),
      totalScore: game.totalScore,
      ...(completed ? { completed: true } : {}),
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
