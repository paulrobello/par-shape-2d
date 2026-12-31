'use client';

import { Conflict, GameSaves, GoogleAuth, ParTransport, type Status } from '@paulrobello/game-saves';
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { isCheckpoint, RECOVERY_KEY, type Checkpoint } from '@/game/saves/checkpoint';
import type { SaveLoadManager } from '@/game/core/managers/SaveLoadManager';
import { Icon } from '@/components/Icon';
import './cloud.css';

const origin = 'https://rtdb.pardev.net';
const slot = 'par-shape-2d';
const linkKey = slot + '.cloud.v1';

const statusText: Record<Status, string> = {
  guest: 'Sign in to sync your unlocked level and banked points. Each attempt starts with a fresh board.',
  busy: 'Connecting…',
  ready: 'Linked to Google. Completed levels sync automatically.',
  offline: 'Couldn’t connect. Keep playing locally, or check your connection and allow sign-in popups.',
  denied: 'Cloud access denied. Choose an account with a verified email.',
  expired: 'Your Google session changed. Sign in again to resume syncing.',
  preview: 'Review the cloud copy before replacing your device save.',
  conflict: 'Choose which progress to keep. The other copy will be replaced.',
  changed: 'Another device saved first. Review the latest cloud copy.',
  invalid: 'Incompatible save. Your local progress is unchanged.',
  deleteFailed: 'Deletion failed. Your account is still linked.',
  logoutFailed: 'Sync is off. Retry to end your Google session on the save service.',
};

type Action = 'local' | 'cloud' | 'logout' | 'delete' | 'recovery' | number;

function summary(progress: Checkpoint): string {
  const label = progress.completed ? 'Game complete' : `Level ${progress.level}`;
  return `${label} · ${progress.totalScore.toLocaleString()} points`;
}

function recovery(): Checkpoint | null {
  try {
    const raw = localStorage.getItem(RECOVERY_KEY);
    const previous = raw && JSON.parse(raw);
    return isCheckpoint(previous) ? previous : null;
  } catch {
    return null;
  }
}

// GameScreens stays mounted while its title, HUD and pause sheet alternate.
export function useCloudControls(manager: SaveLoadManager, started: boolean, onRestore: () => void) {
  const { progress, writable, error } = useSyncExternalStore(manager.listen, manager.getSnapshot, manager.getSnapshot);
  const [action, setAction] = useState<Action | null>(null);
  const [, refresh] = useReducer(n => n + 1, 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [session] = useState(() => {
    if (typeof window === 'undefined' || location.origin !== 'https://screw-sort.pardev.net') return null;
    try {
      const auth = new GoogleAuth(origin, { selectAccount: true });
      const state = { playing: started, restoring: false, reviewing: false, mounted: true };
      const saves = new GameSaves<Checkpoint>({
        auth, transport: new ParTransport(origin, 'par_shape_2d', slot),
        storage: localStorage, key: linkKey, version: 1,
        local: () => manager.getSnapshot().progress,
        validate: isCheckpoint,
        active: () => state.mounted && manager.getSnapshot().writable && !manager.getSnapshot().error,
        changed: refresh,
        apply: value => {
          // Only a confirmed player choice may discard a board in progress.
          if (state.playing && !state.restoring) throw new Conflict();
          manager.replace(value);
        },
      });
      return {
        auth, saves,
        start(playing: boolean, reviewing: boolean) {
          state.playing = playing;
          state.mounted = true;
          state.reviewing = reviewing;
        },
        stop() { state.mounted = false; },
        canSync() { return !state.reviewing && state.mounted; },
        async resolve(choice: 'local' | 'cloud' | number) {
          state.restoring = choice !== 'local';
          try { await saves.resolve(choice); }
          finally { state.restoring = false; }
        },
      };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!session) return;
    const { saves } = session;
    session.start(started, action !== null);
    const sync = () => {
      if (session.canSync() && saves.connected && ['ready', 'offline'].includes(saves.status)) void saves.sync();
    };
    const flush = () => {
      if (session.canSync() && saves.connected && saves.status === 'ready') {
        const progressAtBlur = manager.getSnapshot().progress;
        void saves.flush().then(() => {
          if (manager.getSnapshot().progress !== progressAtBlur) sync();
        });
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === linkKey && session.canSync() && manager.getSnapshot().writable) void saves.sync();
    };
    if (writable) queueMicrotask(sync);
    const timer = window.setInterval(sync, 30_000);
    window.addEventListener('online', sync);
    window.addEventListener('focus', sync);
    window.addEventListener('blur', flush);
    window.addEventListener('storage', onStorage);
    return () => {
      session.stop();
      clearInterval(timer);
      window.removeEventListener('online', sync);
      window.removeEventListener('focus', sync);
      window.removeEventListener('blur', flush);
      window.removeEventListener('storage', onStorage);
    };
  }, [session, started, progress, writable, action, manager]);

  const warning = error || (!writable && typeof document !== 'undefined' && !document.hidden ? 'Another tab is saving. Close it to save here.' : null);
  if (!session) return { progress, controls: warning && <p role="status">{warning}</p> };
  const { saves, auth } = session;
  const { status, connected, other } = saves;
  const disabled = !writable || !!error || status === 'busy';
  const previous = recovery();
  const close = () => {
    setAction(null);
    if (saves.status === 'preview') saves.cancelPreview();
    dialog.current?.close();
  };
  const confirm = async (choice: Action) => {
    if (disabled) return;
    setAction(null);
    if (choice === 'logout' || choice === 'delete') {
      await saves.signOut({ deleteCloud: choice === 'delete' });
      return;
    }
    if (choice === 'recovery') {
      if (previous) {
        try {
          manager.replace(previous);
        } catch {
          return;
        }
        close();
        if (started) onRestore();
      }
      return;
    }
    await session.resolve(choice);
    if (choice !== 'local' && saves.status === 'ready' && manager.getSnapshot().progress !== progress && started) {
      close();
      onRestore();
    }
  };
  const description = action === 'delete' ? 'Permanently delete this game’s cloud save and its history? Your device copy stays here.' :
    action === 'logout' ? 'Keep both saves and end the shared sign-in session? Other games using this service may also sign out.' :
    action === 'local' ? `Upload ${summary(progress)} to your account and replace any cloud copy?` :
    action === 'recovery' ? 'Restore the previous device save? If connected, this change will sync to the cloud.' :
    typeof action === 'number' ? 'Replace both saves with this recovery copy?' :
    'Replace your device save with the cloud copy?';
  const controls = (
    <>
      {warning && <p role="status">{warning}</p>}
      <button className="cloud-trigger" type="button" aria-label="Open cloud saves" onClick={() => dialog.current?.showModal()}>
        <Icon name="cloud" size={18} /> Cloud saves{['conflict', 'changed', 'expired', 'denied'].includes(status) && ' · Review'}
      </button>
      <dialog ref={dialog} aria-labelledby="cloud-title" className="cloud-dialog" onCancel={close}>
        <div className="cloud-dialog-inner">
          <button type="button" className="cloud-close" aria-label="Close cloud saves" onClick={close}><Icon name="close" /></button>
          <h2 id="cloud-title">Cloud saves</h2>
          {action !== null ? (
            <>
              <p>{description}</p>
              {started && (action === 'cloud' || action === 'recovery' || typeof action === 'number') &&
                <p>This will replace the current board.</p>}
              <div className="cloud-actions">
                <button className="ui-button" onClick={() => setAction(null)}>Cancel</button>
                <button className={action === 'delete' ? 'ui-button cloud-danger' : 'ui-button primary'} disabled={disabled}
                  onClick={() => void confirm(action)}>{action === 'delete' ? 'Delete and sign out' : 'Confirm'}</button>
              </div>
            </>
          ) : (
            <>
              {connected && auth.accountEmail && <p className="cloud-account">{auth.accountEmail}</p>}
              <p role="status">{error ?? (!writable ? 'Return to the active game tab to sync.' :
                status === 'conflict' && !other ? 'No cloud save yet. Upload this device’s progress to start syncing.' : statusText[status])}</p>
              <div className="cloud-comparison">
                <p>On this device<br /><strong>{summary(progress)}</strong></p>
                {other && <p>In the cloud<br /><strong>{summary(other)}</strong></p>}
                {connected && !!saves.cloudUpdatedAt && <p>Cloud updated {new Date(saves.cloudUpdatedAt).toLocaleString()}</p>}
              </div>
              <div className="cloud-actions">
                {(!connected || status === 'expired' || status === 'denied') && status !== 'logoutFailed' &&
                  <button className="ui-button primary" disabled={disabled} onClick={() => void saves.signIn()}>
                    {status === 'denied' ? 'Switch Google account' : 'Sign in with Google'}
                  </button>}
                {status === 'denied' && <button className="ui-button" disabled={disabled} onClick={() => void saves.preview()}>Retry access</button>}
                {status === 'conflict' && <button className="ui-button" disabled={disabled} onClick={() => setAction('local')}>Use this device</button>}
                {other && <button className="ui-button primary" disabled={disabled} onClick={() => setAction('cloud')}>Load cloud save</button>}
                {status === 'preview' && <button className="ui-button" onClick={() => saves.cancelPreview()}>Cancel review</button>}
                {status === 'changed' && <button className="ui-button" disabled={disabled} onClick={() => void saves.preview()}>Review again</button>}
                {connected && (status === 'ready' || status === 'offline') && <>
                  <button className="ui-button" disabled={disabled} onClick={() => void saves.preview()}>Load cloud save</button>
                  <button className="ui-button" disabled={disabled} onClick={() => void saves.sync()}>Sync now</button>
                </>}
                {status === 'logoutFailed' && <button className="ui-button" onClick={() => void saves.signOut()}>Retry sign out</button>}
              </div>
              {status === 'ready' && saves.history.length > 0 && <details className="cloud-history">
                <summary>Save history</summary>
                {saves.history.map((copy, index) => <button key={index} className="ui-button" disabled={disabled} onClick={() => setAction(index)}>
                  {summary(copy.value)} · {new Date(copy.time).toLocaleDateString()}
                </button>)}
              </details>}
              {previous && !other && <button className="cloud-secondary" disabled={disabled} onClick={() => setAction('recovery')}>
                Restore device copy · {summary(previous)}
              </button>}
              {connected && status !== 'preview' && <div className="cloud-actions">
                <button className="ui-button" disabled={disabled} onClick={() => setAction('logout')}>Sign out</button>
                {status !== 'denied' && <button className="ui-button cloud-danger" disabled={disabled} onClick={() => setAction('delete')}>Delete cloud save</button>}
              </div>}
            </>
          )}
        </div>
      </dialog>
    </>
  );
  return { progress, controls };
}
