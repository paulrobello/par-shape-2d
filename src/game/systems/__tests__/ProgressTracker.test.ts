import { describe, expect, it } from 'vitest';
import { EventBus } from '../../events/EventBus';
import { ProgressTracker } from '../ProgressTracker';
import type { ProgressUpdatedEvent } from '../../events/EventTypes';

describe('ProgressTracker progress updates', () => {
  it('emits count changes even when rounded percentage is unchanged', async () => {
    const bus = new EventBus();
    const tracker = new ProgressTracker(bus);
    const updates: Array<{ totalScrews: number; screwsInContainer: number; progress: number }> = [];
    bus.subscribe('progress:updated', event => {
      const progressEvent = event as ProgressUpdatedEvent;
      updates.push({
        totalScrews: progressEvent.totalScrews,
        screwsInContainer: progressEvent.screwsInContainer,
        progress: progressEvent.progress,
      });
    });
    await tracker.initialize();

    tracker.setTotalScrews(119);
    bus.emit({ type: 'container:removed', timestamp: Date.now(), containerIndex: 0, color: 'red', screwIds: ['a'] });
    bus.emit({ type: 'container:removed', timestamp: Date.now(), containerIndex: 1, color: 'blue', screwIds: ['b'] });

    expect(updates.at(-2)).toMatchObject({ totalScrews: 119, screwsInContainer: 1, progress: 0 });
    expect(updates.at(-1)).toMatchObject({ totalScrews: 119, screwsInContainer: 2, progress: 1 });
    tracker.destroy();
  });
});
