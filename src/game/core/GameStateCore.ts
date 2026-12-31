/**
 * Core Game State Management
 * Handles only essential game state, scoring, and level management
 */

import { MAX_LEVEL, type Checkpoint } from '../saves/checkpoint';
import { BaseSystem } from './BaseSystem';
import { EventBus } from '../events/EventBus';
import { GameState as IGameState, Level } from '@/types/game';
import { DEBUG_CONFIG, getTotalLayersForLevel } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import {
  ScrewCollectedEvent,
  BoundsChangedEvent,
  LayerClearedEvent,
  AllLayersClearedEvent,
  LevelWinConditionMetEvent,
  LayersUpdatedEvent,
  ShapeDestroyedEvent,
  GameStateRequestEvent,
  GameStateRestoreEvent
} from '../events/EventTypes';

export class GameStateCore extends BaseSystem {
  private state: IGameState;
  private level: Level;
  private hasUnsavedChanges = false;
  private isResetting = false;
  private finalLevelCompleted = false;

  constructor(eventBus: EventBus) {
    super(eventBus, 'GameStateCore');
    this.state = this.createInitialState();
    this.level = this.createInitialLevel();
  }

  /**
   * Lifecycle hook invoked when the system becomes active.
   *
   * Wires up the game-state event subscriptions (scoring, layer/level
   * coordination, shape tracking, and save/restore handoff). Emits no
   * `system:initialized` event of its own beyond what `BaseSystem` provides.
   */
  protected async onInitialize(): Promise<void> {
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    // Game lifecycle events
    this.subscribe('screw:collected', this.handleScrewCollected.bind(this));
    this.subscribe('container:filled', this.handleContainerFilled.bind(this));
    this.subscribe('bounds:changed', this.handleBoundsChanged.bind(this));
    
    // Level management events
    this.subscribe('layer:cleared', this.handleLayerCleared.bind(this));
    this.subscribe('all:layers:cleared', this.handleAllLayersCleared.bind(this));
    // NOTE: next:level:requested is handled by GameEventCoordinator to avoid duplicate level increments
    this.subscribe('level:win:condition:met', this.handleLevelWinConditionMet.bind(this));
    this.subscribe('layers:updated', this.handleLayersUpdated.bind(this));
    
    // Shape events
    this.subscribe('shape:destroyed', this.handleShapeDestroyed.bind(this));

    // Save/load coordination events
    this.subscribe('game:state:request', this.handleGameStateRequest.bind(this));
    this.subscribe('game:state:restore', this.handleGameStateRestore.bind(this));
  }

  private createInitialState(): IGameState {
    return {
      currentLevel: 1,
      levelScore: 0,
      totalScore: 0,
      gameStarted: false,
      gameOver: false,
      levelComplete: false,
      shapesRemovedThisLevel: 0,
    };
  }

  private createInitialLevel(): Level {
    return {
      number: 1,
      totalLayers: getTotalLayersForLevel(1),
      layersGenerated: 0,
      layers: [],
    };
  }

  // Event Handlers
  private handleScrewCollected(event: ScrewCollectedEvent): void {
    if (this.isResetting) {
      // Skip screw collection handling during reset to prevent event loops
      DebugLogger.logConditional(
        DEBUG_CONFIG.logScrewDebug && DEBUG_CONFIG.logSystemLifecycle,
        `⚠️ Skipping screw collection for ${event.screw.id} during reset`
      );
      return;
    }

    // Don't award points immediately - points are now awarded when containers are removed
    DebugLogger.logScrew(`Screw ${event.screw.id} collected to ${event.destination}, but points will be awarded when container is removed`);

    this.markUnsavedChanges();
  }

  private handleContainerFilled(event: import('../events/EventTypes').ContainerFilledEvent): void {
    if (this.isResetting) {
      // Skip container filled handling during reset to prevent event loops
      DebugLogger.logContainer(`⚠️ Skipping container filled scoring during reset`);
      return;
    }

    // Award points for each screw in the filled container (10 points per screw)
    const screwCount = event.screws.length;
    const pointsPerScrew = 10;
    const totalPoints = screwCount * pointsPerScrew;

    this.addScoreForContainerRemoval(totalPoints, screwCount);

    DebugLogger.logContainer(`Container filled and removed: awarded ${totalPoints} points for ${screwCount} screws`);

    this.markUnsavedChanges();
  }

  private handleBoundsChanged(event: BoundsChangedEvent): void {
    DebugLogger.logConditional(
      DEBUG_CONFIG.logBoundsOperations,
      `GameStateCore: Bounds changed to ${event.width}x${event.height}`
    );
    // Core state doesn't need to handle bounds directly
    // Container and HoldingHole managers handle their own positioning
  }

  private handleLayerCleared(event: LayerClearedEvent): void {
    void event;
    // Level completion is now handled by ProgressTracker
    DebugLogger.logConditional(
      DEBUG_CONFIG.logLayerDebug && DEBUG_CONFIG.logLayerOperations,
      'GameStateCore: Layer cleared event received'
    );
  }

  private handleAllLayersCleared(event: AllLayersClearedEvent): void {
    void event;
    DebugLogger.logConditional(
      DEBUG_CONFIG.logLayerDebug && DEBUG_CONFIG.logLayerOperations,
      'GameStateCore: All layers cleared - layer cleanup complete'
    );
    // NOTE: Do NOT mark level as complete here - only ProgressTracker determines completion
    // LayerManager clearing all layers is just a visual/layer management event
    // Level completion is determined by ProgressTracker based on screw collection progress

    DebugLogger.logLayer('GameStateCore: All layers cleared, but level completion is handled by ProgressTracker');

    this.markUnsavedChanges();
  }

  // NOTE: handleNextLevelRequested was removed to prevent duplicate level increments
  // The GameEventCoordinator handles next:level:requested events and calls GameState.nextLevel()

  private handleLevelWinConditionMet(event: LevelWinConditionMetEvent): void {
    if (this.state.levelComplete) {
      return;
    }

    DebugLogger.logProgress(`[GameStateCore] ProgressTracker reported level completion`);
    DebugLogger.logProgress(`[GameStateCore] Progress details: ${event.totalScrews} screws, ${event.finalProgress}% complete`);

    // Add level score to total score once when level is completed
    this.state.levelComplete = true;
    const bankedScore = this.finalLevelCompleted ? 0 : this.state.levelScore;
    this.state.totalScore += bankedScore;
    if (this.state.currentLevel === MAX_LEVEL) this.finalLevelCompleted = true;

    DebugLogger.logGame(`[GameStateCore] Level completed! Added ${bankedScore} to total. New total: ${this.state.totalScore}`);

    this.emit({
      type: 'level:transition:completed',
      timestamp: Date.now(),
      level: this.state.currentLevel,
      score: bankedScore
    });

    this.emit({
      type: 'total:score:updated',
      timestamp: Date.now(),
      totalScore: this.state.totalScore
    });

    this.markUnsavedChanges();
  }

  private handleLayersUpdated(event: LayersUpdatedEvent): void {
    if (this.isResetting) {
      // Skip during reset
      return;
    }

    DebugLogger.logConditional(
      DEBUG_CONFIG.logScrewDebug && DEBUG_CONFIG.logLayerOperations,
      `GameStateCore: Layers updated - ${event.visibleLayers.length} visible layers`
    );
  }

  private handleShapeDestroyed(event: ShapeDestroyedEvent): void {
    void event;
    // Increment shapes removed counter
    this.state.shapesRemovedThisLevel = (this.state.shapesRemovedThisLevel || 0) + 1;
    DebugLogger.logConditional(
      DEBUG_CONFIG.logShapeDestruction,
      `Shape destroyed - shapes removed this level: ${this.state.shapesRemovedThisLevel}`
    );

    this.markUnsavedChanges();
  }

  private handleGameStateRequest(event: GameStateRequestEvent): void {
    if (event.callback) {
      event.callback(this.state, this.level);
    }
  }

  private handleGameStateRestore(event: GameStateRestoreEvent): void {
    this.state = event.gameState || this.createInitialState();
    this.level = event.level || this.createInitialLevel();

    // Emit events to notify other systems of restored state
    if (this.state.gameStarted) {
      this.emit({
        type: 'game:started',
        timestamp: Date.now()
      });
    }

    this.emit({
      type: 'level:started',
      timestamp: Date.now(),
      level: this.state.currentLevel
    });

    DebugLogger.logConditional(
      DEBUG_CONFIG.logScrewDebug && DEBUG_CONFIG.logSystemLifecycle,
      'GameStateCore: State restored from save data'
    );
  }

  // Public API methods (called by other systems)

  /**
   * Marks the game as started on the current level.
   *
   * Resets the `gameOver`/`levelComplete` flags and emits `game:started`
   * followed by `level:started` for the current level. Marks unsaved changes.
   */
  public startGame(checkpoint?: Checkpoint): void {
    if (this.getIsDestroyed()) return;

    if (checkpoint) {
      this.state = { ...this.createInitialState(), currentLevel: checkpoint.level, totalScore: checkpoint.totalScore };
      this.level = { ...this.createInitialLevel(), number: checkpoint.level, totalLayers: getTotalLayersForLevel(checkpoint.level) };
      this.finalLevelCompleted = checkpoint.level === MAX_LEVEL && checkpoint.completed === true;
    }
    this.state.gameStarted = true;
    this.state.gameOver = false;
    this.state.levelComplete = false;

    this.emit({
      type: 'game:started',
      timestamp: Date.now()
    });

    this.emit({
      type: 'level:started',
      timestamp: Date.now(),
      level: this.state.currentLevel
    });

    this.emit({ type: 'total:score:updated', totalScore: this.state.totalScore });
    this.markUnsavedChanges();
  }

  /**
   * Terminates the current run with a game-over state.
   *
   * Uses `totalScore` as the final score (level score was already folded into
   * the total during level completion). Emits `game:over` with reason
   * `holding_holes_full` and the final score. Marks unsaved changes.
   */
  public endGame(): void {
    if (this.getIsDestroyed()) return;

    // Use totalScore directly - levelScore was already added in level completion flow
    // Adding it again would double the final score
    const finalScore = this.state.totalScore;

    this.state.gameOver = true;
    this.state.gameStarted = false;

    this.emit({
      type: 'game:over',
      timestamp: Date.now(),
      reason: 'holding_holes_full',
      finalScore
    });

    this.markUnsavedChanges();
  }

  /**
   * Advances to the next level.
   *
   * Increments `currentLevel`, resets the per-level score, the level-complete
   * flag, and the shapes-removed counter, and rebuilds the `Level` structure
   * with a fresh layer count derived from `getTotalLayersForLevel`. The level
   * score is NOT re-added to the total here (that happens in the level-win
   * handler) to avoid double counting. Emits `level:started` and
   * `level:score:updated`. Marks unsaved changes.
   */
  public nextLevel(): void {
    if (this.getIsDestroyed()) return;
    if (this.state.currentLevel >= MAX_LEVEL) return;

    // NOTE: Level score is already added to total score in the level completion flow
    // Do NOT add it again here to prevent duplication

    this.state.currentLevel++;
    this.state.levelScore = 0;
    this.state.levelComplete = false;
    this.state.shapesRemovedThisLevel = 0;

    this.level = {
      number: this.state.currentLevel,
      totalLayers: getTotalLayersForLevel(this.state.currentLevel),
      layersGenerated: 0,
      layers: [],
    };

    this.emit({
      type: 'level:started',
      timestamp: Date.now(),
      level: this.state.currentLevel
    });

    this.emit({
      type: 'level:score:updated',
      timestamp: Date.now(),
      levelScore: 0,
      level: this.state.currentLevel
    });

    this.markUnsavedChanges();
  }

  /**
   * Restarts the current level while preserving the level number and banked score.
   */
  public restartLevel(): void {
    if (this.getIsDestroyed()) return;

    const { currentLevel, totalScore } = this.state;
    this.state = {
      ...this.createInitialState(),
      currentLevel,
      totalScore,
      gameStarted: true,
    };
    this.level = {
      number: currentLevel,
      totalLayers: getTotalLayersForLevel(currentLevel),
      layersGenerated: 0,
      layers: [],
    };

    this.emit({ type: 'game:started', timestamp: Date.now() });
    this.emit({ type: 'level:started', timestamp: Date.now(), level: currentLevel });
    this.emit({ type: 'level:score:updated', timestamp: Date.now(), levelScore: 0, level: currentLevel });
    this.markUnsavedChanges();
  }

  private addScore(points: number): void {
    this.state.levelScore += points;
    
    this.emit({
      type: 'score:updated',
      timestamp: Date.now(),
      points,
      total: this.state.totalScore + this.state.levelScore,
      reason: 'screw_collected'
    });

    this.emit({
      type: 'level:score:updated',
      timestamp: Date.now(),
      levelScore: this.state.levelScore,
      level: this.state.currentLevel
    });
  }

  private addScoreForContainerRemoval(points: number, screwCount: number): void {
    this.state.levelScore += points;
    
    this.emit({
      type: 'score:updated',
      timestamp: Date.now(),
      points,
      total: this.state.totalScore + this.state.levelScore,
      reason: 'container_removed'
    });

    this.emit({
      type: 'level:score:updated',
      timestamp: Date.now(),
      levelScore: this.state.levelScore,
      level: this.state.currentLevel
    });
    
    DebugLogger.logContainer(`Awarded ${points} points for container removal with ${screwCount} screws. New level score: ${this.state.levelScore}`);
  }

  private markUnsavedChanges(): void {
    if (!this.hasUnsavedChanges) {
      this.hasUnsavedChanges = true;
      this.emit({
        type: 'save:state:changed',
        timestamp: Date.now(),
        hasUnsavedChanges: true
      });
    }
  }

  /**
   * Resets all game state to the initial level-1 values.
   *
   * Sets `isResetting` for the duration of the reset so event handlers can
   * skip scoring/processing that would otherwise race with the teardown.
   * Clears unsaved-changes state and emits `save:state:changed`.
   */
  public reset(): void {
    if (this.getIsDestroyed()) return;

    DebugLogger.logConditional(
      DEBUG_CONFIG.logSystemLifecycle,
      '🔄 GameStateCore: Starting reset operation'
    );
    this.isResetting = true;

    this.state = this.createInitialState();
    this.level = this.createInitialLevel();
    this.finalLevelCompleted = false;

    this.hasUnsavedChanges = false;
    this.emit({
      type: 'save:state:changed',
      timestamp: Date.now(),
      hasUnsavedChanges: false
    });

    this.isResetting = false;
    DebugLogger.logConditional(
      DEBUG_CONFIG.logSystemLifecycle,
      '✅ GameStateCore: Reset operation completed'
    );
  }

  // Getter methods for other systems

  /**
   * Returns a shallow copy of the current game state.
   *
   * The copy prevents callers from mutating internal state directly. Nested
   * fields are shared by reference, so treat the result as read-only.
   *
   * @returns A snapshot of the current `GameState`.
   */
  public getState(): IGameState {
    return { ...this.state };
  }

  /**
   * Returns a copy of the current level, including a fresh array of its layers.
   *
   * @returns A snapshot of the current `Level`.
   */
  public getLevel(): Level {
    return { ...this.level, layers: [...this.level.layers] };
  }

  /**
   * Whether there are state changes that have not been persisted.
   *
   * @returns `true` if unsaved changes have been recorded since the last save/clear.
   */
  public hasUnsavedData(): boolean {
    return this.hasUnsavedChanges;
  }

  /**
   * Clears the unsaved-changes flag and emits `save:state:changed` with
   * `hasUnsavedChanges: false`. Called after a successful save.
   */
  public clearUnsavedChanges(): void {
    this.hasUnsavedChanges = false;
    this.emit({
      type: 'save:state:changed',
      timestamp: Date.now(),
      hasUnsavedChanges: false
    });
  }
}
