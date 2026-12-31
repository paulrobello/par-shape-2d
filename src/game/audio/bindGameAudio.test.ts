import { afterEach, expect, it, vi } from 'vitest';
import { EventBus } from '@/game/events/EventBus';
import { GameAudio } from './GameAudio';
import { bindGameAudio } from './bindGameAudio';

afterEach(() => { vi.unstubAllGlobals(); });

it('drives audio from actual level transitions and releases subscriptions on unmount', () => {
  vi.stubGlobal('document', { hidden: false });
  const bus = new EventBus();
  const audio = new GameAudio();
  const play = vi.spyOn(audio, 'play');
  const unlock = vi.spyOn(audio, 'unlock').mockImplementation(() => {});
  const unbind = bindGameAudio(bus, audio);
  const level = { type: 'level:started', timestamp: 1, level: 1 } as const;
  const tray = { type: 'container:filled', timestamp: 1, containerIndex: 0, color: 'red', screws: ['1','2','3'] } as const;
  const emitTray = () => bus.emit({ ...tray, screws: [...tray.screws] });
  emitTray();
  expect(play).not.toHaveBeenCalled();
  bus.emit(level);
  emitTray();
  bus.emit({ type: 'game:paused', timestamp: 2 });
  emitTray();
  bus.emit({ type: 'game:resumed', timestamp: 3 });
  bus.emit({ type: 'level:win:condition:met', totalScrews: 3, finalProgress: 100, timestamp: 4 });
  emitTray();
  bus.emit({ type: 'level:started', level: 2, timestamp: 5 });
  bus.emit({ type: 'game:over', reason: 'holding_holes_full', finalScore: 10, timestamp: 6 });
  unbind();
  bus.emit(level);
  emitTray();
  expect(unlock).toHaveBeenCalledTimes(3);
  expect(play.mock.calls).toEqual([['tray'], ['win'], ['loss']]);
  audio.dispose();
});
