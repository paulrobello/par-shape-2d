/**
 * Refactored GameManager implementation using modular architecture
 * Delegates responsibilities to specialized manager modules for better maintainability
 */

import { BaseSystem } from './BaseSystem';
import { MAX_LEVEL } from '../saves/checkpoint';
import { GameLoop } from './GameLoop';
import { EventBus } from '../events/EventBus';
import { DEBUG_CONFIG } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import { EventEmissionUtils } from '@/shared/utils/EventEmissionUtils';
import { Screw, Vector2 } from '@/types/game';
import {
  DebugModeToggledEvent,
  ScrewClickedEvent,
  GameOverEvent,
  LevelWinConditionMetEvent
} from '../events/EventTypes';
import { notifyUserClick } from '@/shared/utils/CollisionUtils';

// Import all manager modules
import {
  GameStateManager,
  GameRenderManager,
  GameUIManager,
  GameTimerManager,
  GameDebugManager,
  GameEventCoordinator,
  ManagerContext
} from './managers';
// Collaborators extracted in ARC-017
import { InputManager, type InputManagerHandlers } from './InputManager';
import { ScrewPicker } from './ScrewPicker';

// Simplified state for the main GameManager
interface GameManagerState {
  gameLoop: GameLoop;
  systemCoordinator: import('./SystemCoordinator').SystemCoordinator | null;
}

export class GameManager extends BaseSystem {
  private state: GameManagerState;

  // Manager modules
  private stateManager: GameStateManager;
  private renderManager: GameRenderManager;
  private uiManager: GameUIManager;
  private timerManager: GameTimerManager;
  private debugManager: GameDebugManager;
  private eventCoordinator: GameEventCoordinator;

  // Collaborators (ARC-017): input plumbing + screw hit-testing
  private readonly screwPicker: ScrewPicker;
  private focusedScrew: Screw | null = null;
  private readonly inputManager: InputManager;

  // Store bound event handlers for proper cleanup
  private readonly boundEventHandlers: InputManagerHandlers;

  constructor(eventBus: EventBus) {
    super(eventBus, 'GameManager');

    // Initialize all manager modules
    this.stateManager = new GameStateManager();
    this.renderManager = new GameRenderManager();
    this.uiManager = new GameUIManager();
    this.timerManager = new GameTimerManager();
    this.debugManager = new GameDebugManager();
    this.eventCoordinator = new GameEventCoordinator(this.eventBus);

    // Bind event handlers once for proper cleanup
    this.boundEventHandlers = {
      handleClick: this.handleClick.bind(this),
      handleTouchStart: this.handleTouchStart.bind(this),
      handleTouchEnd: this.handleTouchEnd.bind(this),
      handleKeyDown: this.handleKeyDown.bind(this),
      handleKeyUp: this.handleKeyUp.bind(this)
    };

    // Set up dependencies
    this.setupManagerDependencies();

    // Initialize simplified state
    this.state = {
      gameLoop: new GameLoop(60, this.update.bind(this), this.renderFrame.bind(this)),
      systemCoordinator: null
    };

    // Collaborators (ARC-017). Deps are provider callbacks so values wired after
    // construction (SystemCoordinator) resolve at call time and neither
    // collaborator holds a parent reference.
    this.inputManager = new InputManager({
      getRenderState: () => this.renderManager.getRenderState()
    });
    this.screwPicker = new ScrewPicker({
      getRenderState: () => this.renderManager.getRenderState(),
      getScrewManager: () => this.state.systemCoordinator?.getScrewManager(),
      getAvailableHolesByColor: () =>
        this.state.systemCoordinator?.getGameState()?.getAvailableHolesByColor() ?? new Map<string, number>()
    });
  }

  private setupManagerDependencies(): void {
    // Set up dependency injection for managers
    this.renderManager.setDependencies(
      this.stateManager,
      this.uiManager,
      this.debugManager
    );

    // Create manager context for event coordinator
    const managerContext: ManagerContext = {
      stateManager: this.stateManager,
      renderManager: this.renderManager,
      uiManager: this.uiManager,
      timerManager: this.timerManager,
      debugManager: this.debugManager,
      eventCoordinator: this.eventCoordinator
    };

    this.eventCoordinator.setManagers(managerContext);
  }

  /**
   * Lifecycle hook (BaseSystem). Wires the GameEventCoordinator's event
   * handlers and emits the `system:initialized` event used by the
   * EventFlowValidator to confirm boot order.
   */
  protected async onInitialize(): Promise<void> {
    this.eventCoordinator.setupEventHandlers();

    // Emit initialization event for EventFlowValidator
    EventEmissionUtils.emitSystemInitialized(this.eventBus, 'GameManager');
  }

  /**
   * Injects the SystemCoordinator that owns the game's subsystems (ScrewManager,
   * GameState, etc.). Must be called before {@link initializeCanvas} so the
   * coordinator is available to the render and event-coordination sub-managers
   * and to the {@link ScrewPicker} lookup providers.
   */
  public setSystemCoordinator(coordinator: import('./SystemCoordinator').SystemCoordinator): void {
    this.state.systemCoordinator = coordinator;
    this.eventCoordinator.setSystemCoordinator(coordinator);
    this.renderManager.setSystemCoordinator(coordinator);
  }

  /**
   * Binds the game to a canvas: initializes the render manager, registers DOM
   * input listeners (via {@link InputManager}), emits the initial bounds-changed
   * event, and requests state restoration. Throws if canvas initialization fails.
   * No-op unless this system is active.
   */
  public initializeCanvas(canvas: HTMLCanvasElement): void {
    if (this.getIsDestroyed()) return;
    const success = this.renderManager.initializeCanvas(canvas);

    if (!success) {
      throw new Error('Unable to initialize canvas');
    }

    DebugLogger.logGame(`GameManager initialized: Canvas ${canvas.width}x${canvas.height}`);

    // Set up event listeners (delegated to InputManager — ARC-017)
    this.inputManager.attach(canvas, this.boundEventHandlers);

    // Emit bounds changed event
    this.emitBoundsChanged();

    // Try to restore game state
    EventEmissionUtils.emit(this.eventBus, 'restore:requested');
  }

  /** Starts the fixed-step game loop (60 Hz). No-op unless this system is active. */
  public start(): void {
    if (this.getIsDestroyed()) return;
    this.state.gameLoop.start();
    DebugLogger.logGame('Game loop started');
  }

  /** Stops the game loop. No-op unless this system is active. */
  public stop(): void {
    if (this.getIsDestroyed()) return;
    this.state.gameLoop.stop();
    DebugLogger.logGame('Game loop stopped');
  }

  /**
   * Recomputes canvas size and scaling in the render manager, then re-emits the
   * bounds-changed event so dependent systems pick up the new viewport. Call
   * after the canvas element is resized by the host (e.g. on window resize).
   */
  public updateCanvasSize(): void {
    if (this.getIsDestroyed()) return;
    this.renderManager.updateCanvasSize();
    this.emitBoundsChanged();
    this.renderManager.render();
  }

  /**
   * BaseSystem render override — intentionally a no-op. GameManager renders
   * through its own {@link GameLoop} -> {@link renderFrame} path rather than the
   * BaseSystem render traversal; the `context` argument is therefore unused.
   */
  // BaseSystem render method - override required
  public render(context: CanvasRenderingContext2D): void {
    void context; // We use our own context from render manager
    // GameManager doesn't use the BaseSystem render pattern
    // It renders through the GameLoop instead
  }

  /**
   * Per-frame update invoked by the {@link GameLoop}. Forwards the delta time to
   * the SystemCoordinator, which drives every game subsystem's update. No-op
   * unless this system is active and a coordinator is wired.
   */
  // GameLoop methods
  public update(deltaTime: number): void {
    if (this.getIsDestroyed()) return;
    if (this.uiManager.isMenuOverlayVisible() || !this.stateManager.isGameActive()) return;
    // Update all systems through SystemCoordinator
    if (this.state.systemCoordinator) {
      this.state.systemCoordinator.update(deltaTime);
    }
  }

  // GameLoop render method
  private renderFrame(): void {
    if (this.uiManager.isMenuOverlayVisible() || !this.stateManager.isGameActive()) return;
    this.renderManager.render();
    if (this.focusedScrew) this.renderManager.drawSelection(this.focusedScrew.position);
  }

  // Input event handling

  private handleClick(event: MouseEvent): void {
    const point = this.inputManager.mouseEventToPoint(event);
    this.handleGameInput(point, 'mouse');
  }

  private handleTouchStart(event: TouchEvent): void {
    event.preventDefault();
  }

  private handleTouchEnd(event: TouchEvent): void {
    event.preventDefault();
    const point = this.inputManager.touchEventToPoint(event);
    this.handleGameInput(point, 'touch');
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        window.matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 530px)').matches) return;
    const key = event.key.toLowerCase();
    const control = event.target instanceof HTMLElement && event.target.closest('button, a, input, select, textarea, summary');
    const state = this.stateManager.getGameState();
    const playing = state.gameStarted && !state.gameOver && !state.levelComplete && !state.levelWon && !this.uiManager.isMenuOverlayVisible();
    if (playing && key.startsWith('arrow')) {
      event.preventDefault();
      const screws = this.screwPicker.visibleScrews()
        .filter(screw => !this.state.systemCoordinator?.getScrewManager()?.isScrewBlocked(screw.id))
        .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
      const index = this.focusedScrew ? screws.indexOf(this.focusedScrew) : -1;
      const forward = key === 'arrowright' || key === 'arrowdown';
      if (screws.length === 0) {
        this.focusedScrew = null;
        return;
      }
      const start = index < 0 && !forward ? 0 : index;
      const next = (start + (forward ? 1 : -1) + screws.length) % screws.length;
      this.focusedScrew = screws[next] ?? null;
      this.renderManager.getRenderState().canvas?.focus({ preventScroll: true });
      return;
    }
    if (key === ' ' || key === 'enter') {
      if (control) return;
      event.preventDefault();
      if (state.gameOver) this.restart();
      else if (state.levelComplete) this.nextLevel();
      else if (!state.gameStarted) this.startGame();
      else if (key === ' ') this.togglePause();
      else if (playing && this.focusedScrew) {
        if (this.screwPicker.visibleScrews().includes(this.focusedScrew)) {
          this.selectScrew(this.focusedScrew, this.focusedScrew.position);
        }
        this.focusedScrew = null;
      } else if (this.uiManager.isMenuOverlayVisible()) this.togglePause();
      return;
    }
    if (!state.gameStarted || state.levelComplete || state.levelWon) return;
    // Track Shift key state for debug bypass
    if (event.key === 'Shift') {
      this.debugManager.setShiftKeyPressed(true);
    }

    switch (key) {
      case 'd':
        this.toggleDebug();
        break;
      case 'r':
        this.restart();
        break;
      case 'g':
        if (this.debugManager.isDebugMode() && !this.uiManager.isMenuOverlayVisible()) this.handleGameOver();
        break;
      case 'c':
        // Debug: trigger level complete sequence (only in debug mode)
        if (this.debugManager.isDebugMode() && !this.uiManager.isMenuOverlayVisible()) {
          this.handleDebugLevelComplete();
        }
        break;
      case 'escape':
        event.preventDefault();
        this.togglePause();
        break;
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    // Track Shift key release
    if (event.key === 'Shift') {
      this.debugManager.setShiftKeyPressed(false);
    }
  }

  private handleGameInput(point: Vector2, inputType: 'mouse' | 'touch'): void {
    // Notify collision system of user interaction for debug logging
    notifyUserClick();

    const gameState = this.stateManager.getGameState();
    if (!gameState.gameStarted || gameState.gameOver || gameState.levelWon ||
        gameState.levelComplete || this.uiManager.isMenuOverlayVisible()) return;

    // Handle screw interaction (delegated to ScrewPicker — ARC-017)
    this.focusedScrew = null;
    const screw = this.screwPicker.findScrewAtPoint(point, inputType);
    if (screw) this.selectScrew(screw, point);
  }

  private selectScrew(screw: Screw, position: Vector2): void {
    EventEmissionUtils.emit<ScrewClickedEvent>(this.eventBus, 'screw:clicked', {
      screw, position, forceRemoval: this.debugManager.isDebugBypassEnabled()
    });
  }

  public countdownSeconds(): number | null {
    return this.timerManager.countdownSeconds();
  }

  public describeBoard(): string {
    const { virtualGameWidth: width, virtualGameHeight: height, containers, holdingHoles } = this.renderManager.getRenderState();
    const screws = this.state.systemCoordinator?.getScrewManager();
    return JSON.stringify({
      ...this.getState(),
      coordinates: 'Board units from top left, right and down',
      width, height, countdown: this.countdownSeconds(),
      trays: containers.map(tray => ({ color: tray.color, free: tray.holes.filter(hole => !hole).length })),
      spareSlots: holdingHoles.map(hole => !!hole.screwId),
      screws: this.screwPicker.visibleScrews().map(screw => ({
        ...screw.position, color: screw.color, focused: screw === this.focusedScrew, blocked: screws?.isScrewBlocked(screw.id),
      })),
    });
  }

  public nextLevel(): void {
    this.focusedScrew = null;
    if (!this.stateManager.isLevelComplete()) return;
    if (this.stateManager.getCurrentLevel() === MAX_LEVEL) this.restart();
    else EventEmissionUtils.emit(this.eventBus, 'next:level:requested');
  }

  /**
   * Marks the game as started on the underlying GameState (transitions out of
   * the start screen). Bound as the direct `handleStart` entry point from React
   * (ARC-002). No-op unless this system is active.
   */
  // Game control handlers
  public startGame(): void {
    if (this.getIsDestroyed()) return;
    if (this.uiManager.isMenuOverlayVisible()) this.togglePause();
    this.uiManager.resetUIState();
    this.focusedScrew = null;
    const gameState = this.state.systemCoordinator?.getGameState();
    gameState?.startGame();
  }

  /**
   * Restarts the current level: clears pending timers, resets UI and game state
   * (preserving level number and total score), and emits `game:started` so every
   * subsystem re-initializes. Bound as the direct `handleRestart` entry point
   * from React (ARC-002). No-op unless this system is active.
   */
  public restart(): void {
    if (this.getIsDestroyed()) return;
    DebugLogger.logGame('🔄 Restart requested');
    if (this.uiManager.isMenuOverlayVisible()) this.togglePause();
    this.focusedScrew = null;
    this.timerManager.clearAllTimers();
    this.uiManager.resetUIState();
    this.stateManager.resetGameState(true); // Preserve level and total score

    this.state.systemCoordinator?.getGameState()?.restartLevel();
  }

  /**
   * Flips debug mode on the debug sub-manager and emits `debug:mode:toggled`.
   * Returns the new debug-mode state, or `false` if this system is not active.
   */
  public toggleDebug(): boolean {
    if (this.getIsDestroyed()) return false;
    const newDebugMode = this.debugManager.toggleDebugMode();
    EventEmissionUtils.emit<DebugModeToggledEvent>(this.eventBus, 'debug:mode:toggled', {
      enabled: newDebugMode
    });
    return newDebugMode;
  }

  private handleGameOver(): void {
    DebugLogger.logGame('🚨 Game over triggered manually');
    EventEmissionUtils.emit<GameOverEvent>(this.eventBus, 'game:over', {
      finalScore: this.stateManager.getScore().total,
      reason: 'user_triggered'
    });
  }

  public togglePause(): void {
    if (this.getIsDestroyed() || !this.stateManager.isGameActive() || this.stateManager.isLevelWon()) return;
    this.focusedScrew = null;
    this.uiManager.toggleMenuOverlay();
    const paused = this.uiManager.isMenuOverlayVisible();
    this.timerManager.setPaused(paused);
    EventEmissionUtils.emit(this.eventBus, paused ? 'game:paused' : 'game:resumed');
  }

  private handleDebugLevelComplete(): void {
    DebugLogger.logConditional(DEBUG_CONFIG.logLevelCompletionEffects, '🎆 Debug: Triggering level complete sequence');

    // Get the GameState system and trigger the burst effect manually
    if (this.state.systemCoordinator) {
      const gameState = this.state.systemCoordinator.getGameState();
      if (gameState) {
        const containerManager = gameState.getContainerManager();
        if (containerManager) {
          containerManager.triggerDebugBurstEffect();
        }
      }
    }

    // Emit level win condition met event to trigger level completion
    EventEmissionUtils.emit<LevelWinConditionMetEvent>(this.eventBus, 'level:win:condition:met', {
      totalScrews: 100, // Dummy values for debug
      finalProgress: 100
    });
  }

  public subscribeState(listener: () => void): () => void {
    return this.stateManager.subscribe(listener);
  }

  public getState() {
    return {
      ...this.stateManager.getGameState(),
      paused: this.uiManager.isMenuOverlayVisible(),
      holdingHolesFull: this.uiManager.areHoldingHolesFull(),
    };
  }

  /** Returns whether debug mode is currently enabled. */
  public getDebugMode(): boolean {
    return this.debugManager.isDebugMode();
  }

  // Utility methods

  private emitBoundsChanged(): void {
    const renderState = this.renderManager.getRenderState();
    if (renderState.canvas) {
      // Use virtual game dimensions for bounds, not raw canvas dimensions
      // Virtual dimensions are the logical game space where shapes are placed
      // On desktop: typically 640x800; on mobile: matches canvas dimensions
      const width = renderState.virtualGameWidth;
      const height = renderState.virtualGameHeight;

      EventEmissionUtils.emitBoundsChanged(
        this.eventBus,
        width,
        height,
        renderState.canvasScale || 1,
        this.renderManager.getShapeAreaStartY()
      );

      DebugLogger.logConditional(DEBUG_CONFIG.logBoundsOperations, `🔄 Bounds changed event emitted: ${width}x${height} (virtual), canvas: ${renderState.canvas.width}x${renderState.canvas.height} (scale: ${renderState.canvasScale || 1})`);
    }
  }

  /**
   * Lifecycle hook (BaseSystem). Tears everything down in order: stops the game
   * loop, clears timers, cleans up the event coordinator and render manager, and
   * detaches all DOM input listeners via {@link InputManager.detach}. Must be
   * balanced with {@link onInitialize} / {@link initializeCanvas}.
   */
  // Cleanup
  protected onDestroy(): void {
    // Stop the game loop first to prevent further updates
    this.state.gameLoop.stop();

    this.timerManager.clearAllTimers();
    this.eventCoordinator.cleanup();
    this.renderManager.cleanup();

    // Remove DOM input listeners (delegated to InputManager — ARC-017)
    this.inputManager.detach();
  }
}
