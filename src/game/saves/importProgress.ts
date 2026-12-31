import { CHECKPOINT_KEY, decodeCheckpoint, writeCheckpoint } from './checkpoint';

const legacy = 'https://screws.pardev.net';
const checked = 'screw-sort.imported.v1';

// The previous origin can read its own local storage. Never pass account state or
// checkpoint data through a URL, or replace a save started on this origin.
export async function importProgress(): Promise<void> {
  if (location.origin !== 'https://screw-sort.pardev.net') return;
  try {
    if (localStorage.getItem(checked) || localStorage.getItem(CHECKPOINT_KEY)) return;
  } catch {
    return;
  }
  await new Promise<void>(resolve => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Import previous game progress';
    frame.referrerPolicy = 'no-referrer';
    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
      resolve();
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== legacy ||
          event.data?.type !== 'screw-sort-progress') return;
      try {
        const { checkpoint, audio } = event.data;
        if (typeof checkpoint === 'string' && localStorage.getItem(CHECKPOINT_KEY) === null) {
          writeCheckpoint(localStorage, decodeCheckpoint(checkpoint));
        }
        const key = 'par-shape-2d.audio-settings';
        if (typeof audio === 'string' && audio.length < 512 && !localStorage.getItem(key)) {
          const { music, effects, musicMuted, effectsMuted } = JSON.parse(audio);
          localStorage.setItem(key, JSON.stringify({ music, effects, musicMuted, effectsMuted }));
        }
        localStorage.setItem(checked, '1');
      } catch {
        // Blocked storage or invalid data must not prevent play.
      }
      finish();
    };
    const timer = setTimeout(finish, 2200);
    window.addEventListener('message', receive);
    frame.onerror = finish;
    frame.src = legacy + '/progress';
    document.body.appendChild(frame);
  });
}
