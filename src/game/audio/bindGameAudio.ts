import type { EventBus } from '@/game/events/EventBus';
import type { GameAudio } from './GameAudio';

export function bindGameAudio(bus: EventBus, audio: GameAudio): () => void {
  let active = false;
  const resume = () => {
    if (document.hidden) return;
    active = true;
    audio.stopEffects();
    audio.unlock();
    audio.setPlaying(true);
  };
  const pause = () => {
    active = false;
    audio.setPlaying(false);
    audio.stopEffects();
  };
  const finish = (result: 'win' | 'loss') => {
    if (!active) return;
    pause();
    if (!document.hidden) audio.play(result);
  };
  const subscriptions = [
    bus.subscribe('level:started', resume),
    bus.subscribe('game:resumed', resume),
    bus.subscribe('game:paused', pause),
    bus.subscribe('screw:animation:started', () => { if (active) audio.play('release'); }),
    bus.subscribe('screw:animation:completed', () => { if (active) audio.play('land'); }),
    bus.subscribe('screw:transfer:completed', () => { if (active) audio.play('land'); }),
    bus.subscribe('screw:blocked:clicked', () => { if (active) audio.play('blocked'); }),
    bus.subscribe('container:filled', () => { if (active) audio.play('tray'); }),
    bus.subscribe('level:win:condition:met', () => finish('win')),
    bus.subscribe('game:over', () => finish('loss')),
  ];
  return () => {
    for (const id of subscriptions) bus.unsubscribe(id);
  };
}
