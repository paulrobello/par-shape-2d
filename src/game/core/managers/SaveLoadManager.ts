import { BaseSystem } from '../BaseSystem';
import { EventBus } from '../../events/EventBus';
import { CHECKPOINT_KEY, decodeCheckpoint, INITIAL, MAX_LEVEL, readCheckpoint, writeCheckpoint, type Checkpoint } from '../../saves/checkpoint';

export interface SaveSnapshot {
  progress: Checkpoint;
  writable: boolean;
  error: string | null;
}

export class SaveLoadManager extends BaseSystem {
  private snapshot: SaveSnapshot = { progress: INITIAL, writable: false, error: null };
  private listeners = new Set<() => void>();
  private release?: () => void;
  private pending?: AbortController;

  constructor(eventBus: EventBus) {
    super(eventBus, 'SaveLoadManager');
  }

  protected async onInitialize(): Promise<void> {
    this.subscribe('restore:requested', () => {
      this.read();
      this.emit({ type: 'restore:completed', success: !this.snapshot.error });
    });
    this.subscribe('save:requested', () => this.save(this.snapshot.progress));
    this.subscribe('level:transition:completed', () => {
      this.emit({
        type: 'game:state:request',
        callback: state => {
          const isFinalLevel = state.currentLevel === MAX_LEVEL;
          const level = isFinalLevel ? MAX_LEVEL : state.currentLevel + 1;
          if (state.levelComplete && !this.snapshot.progress.completed && (isFinalLevel || level > this.snapshot.progress.level)) {
            this.save({ level, totalScore: state.totalScore, ...(isFinalLevel ? { completed: true } : {}) });
          }
        },
      });
    });
    if (typeof window !== 'undefined') {
      this.claim();
      window.addEventListener('storage', this.onStorage);
      window.addEventListener('pagehide', this.yield);
      window.addEventListener('pageshow', this.claim);
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  getSnapshot = (): SaveSnapshot => this.snapshot;

  listen = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(change: Partial<SaveSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }

  private read(): void {
    try {
      this.publish({ progress: readCheckpoint(localStorage), error: null });
    } catch {
      this.publish({ error: 'Device save unavailable. You can still play this session.' });
    }
  }

  private onStorage = (event: StorageEvent) => {
    if (event.key === CHECKPOINT_KEY || event.key === null) this.read();
  };

  private onVisibility = () => document.hidden ? this.yield() : this.claim();

  private claim = () => {
    if (this.getIsDestroyed() || document.hidden || this.pending || this.snapshot.writable) return;
    if (!navigator.locks) {
      this.read();
      this.publish({ writable: true });
      return;
    }
    const pending = new AbortController();
    this.pending = pending;
    void navigator.locks.request(CHECKPOINT_KEY, { signal: pending.signal }, async () => {
      if (pending.signal.aborted) return;
      this.read();
      await new Promise<void>(resolve => {
        this.release = resolve;
        this.publish({ writable: true });
      });
    }).catch(() => {
      if (!pending.signal.aborted) this.publish({ error: 'Close the other game tab to save progress.' });
    });
  };

  private yield = () => {
    this.pending?.abort();
    this.pending = undefined;
    this.release?.();
    this.release = undefined;
    this.publish({ writable: false });
  };

  private assertWritable(): void {
    if (!this.snapshot.writable || this.snapshot.error) throw new Error('Saving is unavailable');
    // A storage event can still be queued when a browser without Web Locks saves.
    const latest = readCheckpoint(localStorage);
    const current = this.snapshot.progress;
    if (latest.level !== current.level || latest.totalScore !== current.totalScore || latest.completed !== current.completed) {
      this.publish({ progress: latest });
      throw new Error('A newer device checkpoint is available');
    }
  }

  private save(progress: Checkpoint): void {
    try {
      this.assertWritable();
      writeCheckpoint(localStorage, progress);
      this.publish({ progress });
      this.emit({ type: 'save:completed', success: true });
      this.emit({ type: 'save:state:changed', hasUnsavedChanges: false });
    } catch {
      const error = 'Could not save progress on this device.';
      this.publish({ error });
      this.emit({ type: 'save:completed', success: false, error });
    }
  }

  replace(progress: Checkpoint): void {
    this.assertWritable();
    try {
      writeCheckpoint(localStorage, progress, true);
      this.publish({ progress });
    } catch (error) {
      this.publish({ error: 'Could not store the recovery copy. Your progress is unchanged.' });
      throw error;
    }
  }

  public hasGameInProgress(): boolean {
    return this.snapshot.progress.level > 1;
  }

  public clearSavedGame(): void {
    this.replace(INITIAL);
  }

  public exportSaveData(): string {
    return JSON.stringify(this.snapshot.progress);
  }

  public getSaveDataSize(): number {
    return new Blob([this.exportSaveData()]).size;
  }

  public importSaveData(saveData: string): boolean {
    try {
      this.replace(decodeCheckpoint(saveData));
      return true;
    } catch {
      return false;
    }
  }

  protected onDestroy(): void {
    this.listeners.clear();
    this.yield();
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.onStorage);
      window.removeEventListener('pagehide', this.yield);
      window.removeEventListener('pageshow', this.claim);
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
  }
}
