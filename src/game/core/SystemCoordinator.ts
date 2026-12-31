/**
 * System Coordinator - manages initialization and lifecycle of all event-driven systems
 * Ensures proper startup sequence and system integration
 */

import { BaseSystem } from './BaseSystem';
import { GameManager } from './GameManager';
import { GameState } from './GameState';
import { LayerManager } from '../systems/LayerManager';
import { ScrewManager } from '../systems/ScrewManager';
import { ProgressTracker } from '../systems/ProgressTracker';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { ShapeRegistry } from '../systems/ShapeRegistry';
// Removed precomputation system imports - no longer using precomputation system
import { EventBus } from '../events/EventBus';
import { DebugLogger } from '@/shared/utils/DebugLogger';

/**
 * Closed set of system names registered with the SystemCoordinator. Tightens
 * getSystem() so callers can't request unknown systems by arbitrary string.
 * (ARC-016)
 */
export type SystemName =
  | 'PhysicsWorld'
  | 'GameState'
  | 'ScrewManager'
  | 'ProgressTracker'
  | 'LayerManager'
  | 'GameManager';

export class SystemCoordinator {
  private systems: Map<string, BaseSystem> = new Map();
  private isInitialized = false;
  private isDestroyed = false;

  /**
   * The game event bus, owned by this coordinator (ARC-006). Injected into
   * every BaseSystem and into non-system consumers (debug tools, validator,
   * coordinator) so that two game instances get independent buses.
   */
  private readonly eventBus: EventBus = new EventBus();

  // System instances
  private gameManager: GameManager | null = null;
  private gameState: GameState | null = null;
  private layerManager: LayerManager | null = null;
  private screwManager: ScrewManager | null = null;
  private progressTracker: ProgressTracker | null = null;
  private physicsWorld: PhysicsWorld | null = null;
  // Removed precomputation system references - no longer using precomputation system

  constructor() {
    DebugLogger.logGame('SystemCoordinator created');
  }

  /**
   * Initialize all systems in the correct order
   */
  async initialize(canvas: HTMLCanvasElement): Promise<void> {
    if (this.isInitialized) {
      console.warn('SystemCoordinator is already initialized');
      return;
    }

    try {
      DebugLogger.logGame('Initializing SystemCoordinator...');

      // Initialize ShapeRegistry first
      DebugLogger.logGame('Initializing ShapeRegistry...');
      await ShapeRegistry.getInstance().initialize();
      DebugLogger.logGame('ShapeRegistry initialized');

      // Create systems in dependency order
      this.createSystems();

      // Initialize systems in dependency order
      await this.initializeSystems();

      // Configure the game manager with canvas and coordinator reference
      if (this.gameManager) {
        this.gameManager.setSystemCoordinator(this);
        this.gameManager.initializeCanvas(canvas);
      }

      this.isInitialized = true;
      DebugLogger.logGame('SystemCoordinator initialized successfully');

      // Emit system ready event
      this.eventBus.emit({
        type: 'system:ready',
        timestamp: Date.now()
      });

    } catch (error) {
      console.error('Failed to initialize SystemCoordinator:', error);
      throw error;
    }
  }

  /**
   * Create all system instances
   */
  private createSystems(): void {
    DebugLogger.logGame('Creating systems...');

    // Create systems (no initialization yet)
    this.physicsWorld = new PhysicsWorld(this.eventBus);
    this.gameState = new GameState(this.eventBus);
    // Removed precomputation system creation - no longer using precomputation system
    this.screwManager = new ScrewManager(this.eventBus);
    this.progressTracker = new ProgressTracker(this.eventBus);
    this.layerManager = new LayerManager(this.eventBus);
    this.gameManager = new GameManager(this.eventBus);

    // Register systems
    this.systems.set('PhysicsWorld', this.physicsWorld);
    this.systems.set('GameState', this.gameState);
    // Removed precomputation system registration - no longer using precomputation system
    this.systems.set('ScrewManager', this.screwManager);
    this.systems.set('ProgressTracker', this.progressTracker);
    this.systems.set('LayerManager', this.layerManager);
    this.systems.set('GameManager', this.gameManager);

    DebugLogger.logGame('All systems created');
  }

  /**
   * Initialize systems in dependency order
   */
  private async initializeSystems(): Promise<void> {
    const initOrder = [
      'PhysicsWorld',              // No dependencies
      'GameState',                 // No dependencies  
      // Removed precomputation system from initialization order - no longer using precomputation system
      'ScrewManager',              // Depends on PhysicsWorld events
      'LayerManager',              // Depends on PhysicsWorld and ScrewManager events
      'ProgressTracker',           // Depends on ScrewManager and LayerManager events
      'GameManager'                // Depends on all other systems
    ];

    for (const systemName of initOrder) {
      const system = this.systems.get(systemName);
      if (system) {
        DebugLogger.logGame(`Initializing ${systemName}...`);
        await system.initialize();
        DebugLogger.logGame(`${systemName} initialized successfully`);
      } else {
        throw new Error(`System ${systemName} not found`);
      }
    }
  }

  /**
   * Start the game systems
   */
  public start(): void {
    if (!this.isInitialized) {
      throw new Error('SystemCoordinator must be initialized before starting');
    }

    DebugLogger.logGame('Starting game systems...');
    
    if (this.gameManager) {
      this.gameManager.start();
    } else {
      throw new Error('GameManager not initialized');
    }
  }

  /**
   * Update all systems (called from game loop)
   * Note: GameManager is excluded as it manages its own update loop
   */
  public update(deltaTime: number): void {
    if (!this.isInitialized || this.isDestroyed) {
      return;
    }

    // Update systems that need frame updates
    if (this.physicsWorld) {
      this.physicsWorld.update(deltaTime);
    } else {
      DebugLogger.logPhysics('⚠️ SystemCoordinator: PhysicsWorld not available');
    }
    
    // Update GameState for container animations and other state management
    if (this.gameState) {
      this.gameState.update(deltaTime);
    }
    
    // GameManager is NOT updated here to avoid circular calls
    // GameManager drives the update loop and calls this method
    if (this.screwManager) {
      this.screwManager.update(deltaTime);
    }
    if (this.layerManager) {
      this.layerManager.update(deltaTime);
    }
  }

  /**
   * Render all systems (called from game loop)
   */
  public render(context: CanvasRenderingContext2D): void {
    if (!this.isInitialized || this.isDestroyed) return;

    // Only GameManager handles rendering in our architecture
    if (this.gameManager) {
      this.gameManager.render(context);
    }
  }

  /**
   * Get a specific system instance
   */
  public getSystem<T extends BaseSystem>(systemName: SystemName): T | null {
    return (this.systems.get(systemName) as T) || null;
  }

  /**
   * Get the GameManager instance
   */
  public getGameManager(): GameManager | null {
    return this.gameManager;
  }

  public getLayerManager(): LayerManager | null {
    return this.layerManager;
  }

  public getScrewManager(): ScrewManager | null {
    return this.screwManager;
  }

  public getProgressTracker(): ProgressTracker | null {
    return this.progressTracker;
  }

  public getPhysicsWorld(): PhysicsWorld | null {
    return this.physicsWorld;
  }

  public getGameState(): GameState | null {
    return this.gameState;
  }

  /**
   * Get the event bus owned by this coordinator. Non-system consumers that
   * need the bus (EventFlowValidator, debug tools) should source it from here
   * rather than importing a global singleton. (ARC-006)
   */
  public getEventBus(): EventBus {
    return this.eventBus;
  }

  /**
   * Get system status for debugging
   */
  public getSystemsInfo(): Array<{
    name: string;
    initialized: boolean;
    destroyed: boolean;
    subscriptionCount: number;
  }> {
    return Array.from(this.systems.values()).map(system => system.getSystemInfo());
  }

  /**
   * Handle canvas resize
   */
  public updateCanvasSize(): void {
    if (this.gameManager) {
      this.gameManager.updateCanvasSize();
    }
  }

  /**
   * Clean up all systems
   */
  public destroy(): void {
    if (this.isDestroyed) {
      console.warn('SystemCoordinator is already destroyed');
      return;
    }

    DebugLogger.logGame('Destroying SystemCoordinator...');

    // Destroy systems in reverse order
    const destroyOrder = ['GameManager', 'ProgressTracker', 'LayerManager', 'ScrewManager', 'GameState', 'PhysicsWorld'];

    for (const systemName of destroyOrder) {
      const system = this.systems.get(systemName);
      if (system) {
        DebugLogger.logGame(`Destroying ${systemName}...`);
        system.destroy();
      }
    }

    this.systems.clear();
    this.gameManager = null;
    this.gameState = null;
    this.progressTracker = null;
    this.layerManager = null;
    this.screwManager = null;
    this.physicsWorld = null;

    this.isDestroyed = true;
    DebugLogger.logGame('SystemCoordinator destroyed');
  }

  /**
   * Check if coordinator is initialized
   */
  public getIsInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Check if coordinator is destroyed
   */
  public getIsDestroyed(): boolean {
    return this.isDestroyed;
  }
}
