/**
 * Refactored GameManager implementation using modular architecture
 * Delegates responsibilities to specialized manager modules for better maintainability
 */

import { BaseSystem } from './BaseSystem';
import { GameLoop } from './GameLoop';
import { EventBus } from '../events/EventBus';
import { DEBUG_CONFIG } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import { EventEmissionUtils } from '@/shared/utils/EventEmissionUtils';
import { Vector2 } from '@/types/game';
import { 
  DebugModeToggledEvent,
  ScrewClickedEvent,
  GameOverEvent,
  LevelWinConditionMetEvent
} from '../events/EventTypes';
import { pointInRectangle } from '@/game/utils/MathUtils';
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
    this.executeIfActive(() => {
      const success = this.renderManager.initializeCanvas(canvas);
      
      if (!success) {
        throw new Error('Unable to initialize canvas');
      }

      DebugLogger.logInfo(`GameManager initialized: Canvas ${canvas.width}x${canvas.height}`);

      // Set up event listeners (delegated to InputManager — ARC-017)
      this.inputManager.attach(canvas, this.boundEventHandlers);

      // Emit bounds changed event
      this.emitBoundsChanged();

      // Try to restore game state
      EventEmissionUtils.emit(this.eventBus, 'restore:requested');
    });
  }

  /** Starts the fixed-step game loop (60 Hz). No-op unless this system is active. */
  public start(): void {
    this.executeIfActive(() => {
      this.state.gameLoop.start();
      DebugLogger.logInfo('Game loop started');
    });
  }

  /** Stops the game loop. No-op unless this system is active. */
  public stop(): void {
    this.executeIfActive(() => {
      this.state.gameLoop.stop();
      DebugLogger.logInfo('Game loop stopped');
    });
  }

  /**
   * Recomputes canvas size and scaling in the render manager, then re-emits the
   * bounds-changed event so dependent systems pick up the new viewport. Call
   * after the canvas element is resized by the host (e.g. on window resize).
   */
  public updateCanvasSize(): void {
    this.executeIfActive(() => {
      this.renderManager.updateCanvasSize();
      this.emitBoundsChanged();
    });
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
    // Update all systems through SystemCoordinator
    this.executeIfActive(() => {
      if (this.state.systemCoordinator) {
        this.state.systemCoordinator.update(deltaTime);
      }
    });
  }

  // GameLoop render method
  private renderFrame(): void {
    this.executeIfActive(() => {
      this.renderManager.render();
    });
  }

  // Input event handling

  private handleClick(event: MouseEvent): void {
    this.executeIfActive(() => {
      const point = this.inputManager.mouseEventToPoint(event);
      this.handleGameInput(point, 'mouse');
    });
  }

  private handleTouchStart(event: TouchEvent): void {
    event.preventDefault();
  }

  private handleTouchEnd(event: TouchEvent): void {
    this.executeIfActive(() => {
      event.preventDefault();
      const point = this.inputManager.touchEventToPoint(event);
      this.handleGameInput(point, 'touch');
    });
  }

  private handleKeyDown(event: KeyboardEvent): void {
    this.executeIfActive(() => {
      // Track Shift key state for debug bypass
      if (event.key === 'Shift') {
        this.debugManager.setShiftKeyPressed(true);
      }
      
      switch (event.key.toLowerCase()) {
        case 'd':
          this.toggleDebug();
          break;
        case 'r':
          this.restart();
          break;
        case 'g':
          this.handleGameOver();
          break;
        case 'c':
          // Debug: trigger level complete sequence (only in debug mode)
          if (this.debugManager.isDebugMode()) {
            this.handleDebugLevelComplete();
          }
          break;
        case ' ':
          this.handleSpaceKey();
          break;
        case 'escape':
          this.hideMenuOverlayWithResume();
          break;
      }
    });
  }

  private handleKeyUp(event: KeyboardEvent): void {
    this.executeIfActive(() => {
      // Track Shift key release
      if (event.key === 'Shift') {
        this.debugManager.setShiftKeyPressed(false);
      }
    });
  }

  private handleGameInput(point: Vector2, inputType: 'mouse' | 'touch'): void {
    // Notify collision system of user interaction for debug logging
    notifyUserClick();
    
    const gameState = this.stateManager.getGameState();
    const uiState = this.uiManager.getUIState();

    // Check for menu button clicks when menu button is visible (start screen and during game)
    const isMenuButtonVisible = !gameState.gameOver && !gameState.levelComplete;
    if (isMenuButtonVisible && this.isMenuButtonClicked(point)) {
      if (DEBUG_CONFIG.logSystemLifecycle) {
        DebugLogger.logGame('Menu button clicked, toggling menu overlay');
      }
      this.toggleMenuOverlayWithPause();
      return;
    }

    // Handle level complete screen clicks
    if (gameState.levelComplete) {
      if (DEBUG_CONFIG.logSystemLifecycle) {
        DebugLogger.logGame('Level complete screen clicked, requesting next level');
      }
      EventEmissionUtils.emit(this.eventBus, 'next:level:requested');
      return;
    }

    // Handle game over restart click
    if (gameState.gameOver) {
      if (DEBUG_CONFIG.logSystemLifecycle) {
        DebugLogger.logGame('Game over restart clicked');
      }
      this.restart();
      return;
    }

    if (!gameState.gameStarted) {
      return;
    }

    if (uiState.showMenuOverlay) {
      // Allow click/touch on overlay to resume game (mobile-friendly)
      if (DEBUG_CONFIG.logSystemLifecycle) {
        DebugLogger.logGame('Menu overlay clicked, resuming game');
      }
      this.hideMenuOverlayWithResume();
      return;
    }

    // Handle screw interaction (delegated to ScrewPicker — ARC-017)
    const screw = this.screwPicker.findScrewAtPoint(point, inputType);
    if (screw) {
      EventEmissionUtils.emit<ScrewClickedEvent>(this.eventBus, 'screw:clicked', {
        screw: screw,
        position: point,
        forceRemoval: this.debugManager.isDebugBypassEnabled()
      });
    }
  }

  private isMenuButtonClicked(point: Vector2): boolean {
    // Menu button coordinates match those in GameRenderManager.renderMenuButton()
    const renderState = this.renderManager.getRenderState();
    const buttonX = renderState.virtualGameWidth - 50;
    const buttonY = 15;
    const buttonSize = 30;
    
    const buttonRect = { 
      x: buttonX, 
      y: buttonY, 
      width: buttonSize, 
      height: buttonSize 
    };
    
    const isClicked = pointInRectangle(point, buttonRect);
    
    if (DEBUG_CONFIG.logSystemLifecycle && isClicked) {
      console.log('🎯 Menu button hit test passed:', { 
        clickPoint: point, 
        buttonRect: buttonRect 
      });
    }
    
    return isClicked;
  }

  /**
   * Marks the game as started on the underlying GameState (transitions out of
   * the start screen). Bound as the direct `handleStart` entry point from React
   * (ARC-002). No-op unless this system is active.
   */
  // Game control handlers
  public startGame(): void {
    this.executeIfActive(() => {
      const gameState = this.state.systemCoordinator?.getGameState();
      gameState?.startGame();
    });
  }

  /**
   * Restarts the current level: clears pending timers, resets UI and game state
   * (preserving level number and total score), and emits `game:started` so every
   * subsystem re-initializes. Bound as the direct `handleRestart` entry point
   * from React (ARC-002). No-op unless this system is active.
   */
  public restart(): void {
    this.executeIfActive(() => {
      console.log('🔄 Restart requested');
      this.timerManager.clearAllTimers();
      this.uiManager.resetUIState();
      this.stateManager.resetGameState(true); // Preserve level and total score

      // Reset all game systems by emitting game started event
      if (this.state.systemCoordinator) {
        EventEmissionUtils.emit(this.eventBus, 'game:started');
      }
    });
  }

  /**
   * Flips debug mode on the debug sub-manager and emits `debug:mode:toggled`.
   * Returns the new debug-mode state, or `false` if this system is not active.
   */
  public toggleDebug(): boolean {
    return this.executeIfActive<boolean>(() => {
      const newDebugMode = this.debugManager.toggleDebugMode();
      EventEmissionUtils.emit<DebugModeToggledEvent>(this.eventBus, 'debug:mode:toggled', {
        enabled: newDebugMode
      });
      return newDebugMode;
    }) ?? false;
  }

  private handleGameOver(): void {
    console.log('🚨 Game over triggered manually');
    EventEmissionUtils.emit<GameOverEvent>(this.eventBus, 'game:over', {
      finalScore: this.stateManager.getScore().total,
      reason: 'user_triggered'
    });
  }

  private handleSpaceKey(): void {
    const uiState = this.uiManager.getUIState();
    
    if (uiState.showMenuOverlay) {
      this.hideMenuOverlayWithResume();
    } else {
      this.showMenuOverlayWithPause();
    }
  }

  private toggleMenuOverlayWithPause(): void {
    const uiState = this.uiManager.getUIState();
    
    if (uiState.showMenuOverlay) {
      this.hideMenuOverlayWithResume();
    } else {
      this.showMenuOverlayWithPause();
    }
  }

  private showMenuOverlayWithPause(): void {
    this.uiManager.showMenuOverlay();
    
    // Pause physics when menu is shown
    EventEmissionUtils.emit(this.eventBus, 'game:paused');

    if (DEBUG_CONFIG.logSystemLifecycle) {
      console.log('🔋 Game paused: Menu overlay shown');
    }
  }

  private hideMenuOverlayWithResume(): void {
    this.uiManager.hideMenuOverlay();
    
    // Resume physics when menu is hidden
    EventEmissionUtils.emit(this.eventBus, 'game:resumed');

    if (DEBUG_CONFIG.logSystemLifecycle) {
      console.log('▶️ Game resumed: Menu overlay hidden');
    }
  }

  private handleDebugLevelComplete(): void {
    if (DEBUG_CONFIG.logLevelCompletionEffects) {
      console.log('🎆 Debug: Triggering level complete sequence');
    }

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

  /**
   * Snapshot of the game-facing state consumed by the React HUD/overlays:
   * progress data (total screws, screws collected, progress), plus the
   * `gameOver` / `gameStarted` / `levelComplete` flags.
   */
  // Backward compatibility methods
  public getState(): {
    progressData: { totalScrews: number; screwsInContainer: number; progress: number };
    gameOver: boolean;
    gameStarted: boolean;
    levelComplete: boolean;
  } {
    const gameState = this.stateManager.getGameState();
    return {
      progressData: gameState.progressData,
      gameOver: gameState.gameOver,
      gameStarted: gameState.gameStarted,
      levelComplete: gameState.levelComplete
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

      if (DEBUG_CONFIG.logBoundsOperations) {
        console.log(`🔄 Bounds changed event emitted: ${width}x${height} (virtual), canvas: ${renderState.canvas.width}x${renderState.canvas.height} (scale: ${renderState.canvasScale || 1})`);
      }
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
