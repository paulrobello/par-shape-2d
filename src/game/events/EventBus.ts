/**
 * Game-specific event bus extending shared implementation
 */

import { GameEvent } from './EventTypes';
import { SharedEventBus } from '@/shared/events';

/**
 * Game-specific event bus extending the shared implementation.
 *
 * The bus is no longer a global singleton (ARC-006). It is constructed and
 * owned by `SystemCoordinator` and injected into every `BaseSystem` via
 * constructor. Each `SystemCoordinator` (and therefore each game instance)
 * gets its own independent bus.
 */
export class EventBus extends SharedEventBus<GameEvent> {
  constructor() {
    super({
      maxHistorySize: 1000,
      maxLoopCount: 50,
      enableDebugLogging: false,
      namespace: 'game'
    });
  }

  // All methods are inherited from SharedEventBus
  // No need to re-implement them
}