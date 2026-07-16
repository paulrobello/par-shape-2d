/**
 * GameRenderManager - Manages all rendering operations including canvas, scaling, and drawing
 */

import { IGameRenderManager, RenderState, IGameStateManager, IGameUIManager, IGameDebugManager } from './GameManagerTypes';
import { GAME_CONFIG, UI_CONSTANTS, SCREW_COLORS, DEBUG_CONFIG, LAYOUT_CONSTANTS } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import { ShapeRenderer } from '@/game/rendering/ShapeRenderer';
import { ScrewRenderer } from '@/shared/rendering/components/ScrewRenderer';
import { createRenderContext } from '@/shared/rendering/core/RenderContext';
import { GeometryRenderer } from '@/shared/rendering/core/GeometryRenderer';
import { ProgressBar } from '@/shared/rendering/components/ProgressBar';
import { DeviceDetection } from '@/game/utils/DeviceDetection';

export class GameRenderManager implements IGameRenderManager {
  private state: RenderState;
  
  // Dependencies
  private gameStateManager: IGameStateManager | null = null;
  private uiManager: IGameUIManager | null = null;
  private debugManager: IGameDebugManager | null = null;
  private systemCoordinator: import('../SystemCoordinator').SystemCoordinator | null = null;
  
  // UI Components
  private progressBar: ProgressBar;
  
  // Debug tracking
  private hasBurstEffectLogged = false;
  
  // HUD Constants
  private readonly HUD_MARGIN = 5; // Margin after HUD content
  private readonly PROGRESS_BAR_Y = 15;
  private readonly PROGRESS_BAR_HEIGHT = 16;
  private readonly LINE_SPACING = 18;
  private readonly HUD_LINES = 4; // Progress bar, screws remaining, level, score

  constructor() {
    this.state = this.createInitialState();
    
    // Initialize progress bar
    this.progressBar = new ProgressBar({
      x: 20,
      y: this.PROGRESS_BAR_Y,
      width: 200,
      height: this.PROGRESS_BAR_HEIGHT,
      animationDuration: 300,
      easing: 'ease-out'
    });
  }

  private createInitialState(): RenderState {
    return {
      canvas: null,
      ctx: null,
      canvasScale: 1,
      canvasOffset: { x: 0, y: 0 },
      virtualGameWidth: GAME_CONFIG.canvas.width,
      virtualGameHeight: GAME_CONFIG.canvas.height,
      visibleLayers: [],
      containers: [],
      holdingHoles: [],
      allScrews: [],
      lastRenderLogTime: undefined
    };
  }

  // Dependency injection
  setDependencies(
    gameStateManager: IGameStateManager,
    uiManager: IGameUIManager,
    debugManager: IGameDebugManager
  ): void {
    this.gameStateManager = gameStateManager;
    this.uiManager = uiManager;
    this.debugManager = debugManager;
  }

  setSystemCoordinator(coordinator: import('../SystemCoordinator').SystemCoordinator): void {
    this.systemCoordinator = coordinator;
  }

  getRenderState(): RenderState {
    return { ...this.state };
  }

  initializeCanvas(canvas: HTMLCanvasElement): boolean {
    this.state.canvas = canvas;
    this.state.ctx = canvas.getContext('2d');

    if (!this.state.ctx) {
      console.error('Unable to get 2D rendering context');
      return false;
    }

    // On mobile, use actual canvas dimensions as virtual dimensions to fill screen
    const isMobile = DeviceDetection.isMobileDevice();
    if (isMobile) {
      this.state.virtualGameWidth = canvas.width;
      this.state.virtualGameHeight = canvas.height;
      DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Mobile: Using canvas dimensions ${canvas.width}x${canvas.height} as virtual game dimensions`);
    }

    DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `GameRenderManager initialized: Canvas ${canvas.width}x${canvas.height}, Virtual ${this.state.virtualGameWidth}x${this.state.virtualGameHeight}`);

    // Apply initial canvas scaling
    this.updateCanvasScaling();

    return true;
  }

  updateCanvasSize(): void {
    if (!this.state.canvas) return;
    
    // On mobile, update virtual dimensions to match canvas dimensions
    const isMobile = DeviceDetection.isMobileDevice();
    if (isMobile) {
      this.state.virtualGameWidth = this.state.canvas.width;
      this.state.virtualGameHeight = this.state.canvas.height;
      DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Mobile resize: Updated virtual dimensions to ${this.state.virtualGameWidth}x${this.state.virtualGameHeight}`);
    }
    
    this.updateCanvasScaling();
  }
  
  /**
   * Calculates the actual HUD height dynamically based on all HUD content.
   * This method computes the bottom position of each HUD element and returns
   * the maximum, ensuring the HUD area correctly encompasses all UI elements.
   *
   * HUD elements (top to bottom):
   * 1. Progress bar and text lines (score, level, screws remaining)
   * 2. Containers (colored boxes for collecting screws)
   * 3. Holding holes (temporary screw storage)
   *
   * @returns The Y coordinate where the shape area should begin
   */
  private calculateHUDHeight(): number {
    // Calculate bottom of text area (progress bar + text lines)
    // Text area: progress bar at PROGRESS_BAR_Y, then additional text lines below
    const textAreaBottom = this.PROGRESS_BAR_Y + this.PROGRESS_BAR_HEIGHT + ((this.HUD_LINES - 1) * this.LINE_SPACING);

    // Calculate bottom of containers
    // Containers are positioned with startY as top edge
    const containerBottom = UI_CONSTANTS.containers.startY + UI_CONSTANTS.containers.height;

    // Calculate bottom of holding holes
    // Holding holes use startY as center position, so bottom = startY + radius
    const holdingHoleBottom = UI_CONSTANTS.holdingHoles.startY + UI_CONSTANTS.holdingHoles.radius;

    // HUD height is the maximum bottom position of all elements + margin
    const maxBottom = Math.max(textAreaBottom, containerBottom, holdingHoleBottom);

    return maxBottom + this.HUD_MARGIN;
  }
  
  getShapeAreaStartY(): number {
    // Shape area starts immediately after HUD
    return this.calculateHUDHeight();
  }

  private updateCanvasScaling(): void {
    if (!this.state.canvas || !this.state.ctx) return;

    const canvasWidth = this.state.canvas.width;
    const canvasHeight = this.state.canvas.height;

    // Check if we're on mobile where virtual dimensions match canvas dimensions
    const isMobile = DeviceDetection.isMobileDevice();
    
    if (isMobile && this.state.virtualGameWidth === canvasWidth && this.state.virtualGameHeight === canvasHeight) {
      // Mobile: 1:1 scaling since virtual dimensions match canvas
      this.state.canvasScale = 1;
      this.state.canvasOffset = { x: 0, y: 0 };
      
      // Apply identity transform for mobile
      this.state.ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      // Desktop: Calculate scale to fit virtual game dimensions within canvas
      const scaleX = canvasWidth / this.state.virtualGameWidth;
      const scaleY = canvasHeight / this.state.virtualGameHeight;
      this.state.canvasScale = Math.min(scaleX, scaleY);

      // Calculate offset to center the game
      this.state.canvasOffset = {
        x: (canvasWidth - this.state.virtualGameWidth * this.state.canvasScale) / 2,
        y: (canvasHeight - this.state.virtualGameHeight * this.state.canvasScale) / 2
      };

      // Apply the transform
      this.state.ctx.setTransform(
        this.state.canvasScale, 0, 0, this.state.canvasScale,
        this.state.canvasOffset.x, this.state.canvasOffset.y
      );
    }
  }

  updateRenderData(data: Partial<Pick<RenderState, 'visibleLayers' | 'containers' | 'holdingHoles' | 'allScrews'>>): void {
    // Debug when allScrews data is updated
    if (DEBUG_CONFIG.logScrewDebug && data.allScrews) {
      const transferringScrews = data.allScrews.filter(s => s.isBeingTransferred);
      if (transferringScrews.length > 0) {
        DebugLogger.logScrew(`📊 GameRenderManager.updateRenderData: Received ${data.allScrews.length} screws, ${transferringScrews.length} transferring:`,
          transferringScrews.map(s => ({
            id: s.id,
            isBeingTransferred: s.isBeingTransferred,
            owner: s.owner,
            ownerType: s.ownerType,
            transferProgress: s.transferProgress
          }))
        );
      }
    }
    this.state = { ...this.state, ...data };
  }

  render(): void {
    if (!this.state.ctx || !this.state.canvas || !this.gameStateManager || !this.uiManager || !this.debugManager) return;

    // Save the current transform
    this.state.ctx.save();

    // Reset transform for clearing
    this.state.ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Clear canvas
    this.state.ctx.clearRect(0, 0, this.state.canvas.width, this.state.canvas.height);

    // Set background
    this.state.ctx.fillStyle = '#2C3E50';
    this.state.ctx.fillRect(0, 0, this.state.canvas.width, this.state.canvas.height);

    // Restore the transform
    this.state.ctx.restore();

    // Reapply scaling for rendering game content
    this.updateCanvasScaling();

    const gameState = this.gameStateManager.getGameState();
    const uiState = this.uiManager.getUIState();
    const debugState = this.debugManager.getDebugState();

    if (gameState.gameOver) {
      this.renderGameOver();
      return;
    }

    if (!gameState.gameStarted) {
      this.renderStartScreen();
      return;
    }

    if (gameState.levelComplete) {
      this.renderLevelComplete();
      return;
    }

    // Render game elements
    this.renderGame();

    // Render debug info if enabled
    if (debugState.debugMode) {
      this.renderDebugInfo();
    }

    // Render pulsing red border if holding holes are full
    if (uiState.holdingHolesFull) {
      this.renderPulsingRedBorder();
    }

    // Render menu overlay on top of everything
    if (uiState.showMenuOverlay) {
      this.renderMenuOverlay();
    }
  }

  private renderStartScreen(): void {
    if (!this.state.ctx || !this.gameStateManager) return;

    // Note: Start screen text is now handled by React overlay in GameCanvas.tsx
    // Only render the HUD and menu button for the start screen
    this.renderHUD();
    this.renderMenuButton();
  }

  private renderGameOver(): void {
    if (!this.state.ctx || !this.gameStateManager) return;

    const gameState = this.gameStateManager.getGameState();

    this.state.ctx.fillStyle = '#FF0000';
    this.state.ctx.font = '48px Arial';
    this.state.ctx.textAlign = 'center';
    this.state.ctx.fillText('Game Over', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 - 50);
    this.state.ctx.font = '24px Arial';
    this.state.ctx.fillText(`Final Score: ${gameState.totalScore}`, this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2);
    this.state.ctx.fillText('Click to Restart', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 50);
  }

  private renderLevelComplete(): void {
    if (!this.state.ctx || !this.gameStateManager) return;

    const gameState = this.gameStateManager.getGameState();

    this.state.ctx.fillStyle = '#00FF00';
    this.state.ctx.font = '48px Arial';
    this.state.ctx.textAlign = 'center';
    this.state.ctx.fillText('Level Complete!', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 - 100);
    this.state.ctx.font = '32px Arial';
    this.state.ctx.fillText(`Level ${gameState.currentLevel}`, this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 - 50);
    this.state.ctx.font = '24px Arial';
    this.state.ctx.fillText(`Score: ${gameState.levelScore}`, this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2);
    this.state.ctx.fillText(`Total: ${gameState.totalScore}`, this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 30);
    this.state.ctx.fillText('Click to Continue', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 80);
  }

  private renderGame(): void {
    // Render background areas
    this.renderBackground();
    
    // Render HUD elements first (containers and holding holes)
    this.renderHUD();
    
    // Render shapes and screws on top of HUD elements
    this.renderShapesAndScrews(); // All screws (static and animating) render on top
    
    // Render burst effect on top of game elements
    this.renderBurstEffect();
    
    this.renderMenuButton();
  }

  private renderBackground(): void {
    if (!this.state.ctx) return;

    const shapeAreaStartY = this.getShapeAreaStartY();

    // Render HUD area background - extend to top of canvas
    this.state.ctx.fillStyle = '#222222'; // Dark gray HUD background
    this.state.ctx.fillRect(
      0, 
      0, // Start from very top of canvas
      this.state.virtualGameWidth, 
      shapeAreaStartY // HUD area extends to shape area start
    );

    // Render shape area background (covers everything below HUD to bottom of canvas)
    this.state.ctx.fillStyle = LAYOUT_CONSTANTS.shapeArea.backgroundColor;
    this.state.ctx.fillRect(
      0,
      shapeAreaStartY, // Start after HUD area
      this.state.virtualGameWidth,
      this.state.virtualGameHeight - shapeAreaStartY // Fill to bottom of canvas
    );

    // Add border between HUD and shapes area
    this.state.ctx.strokeStyle = LAYOUT_CONSTANTS.shapeArea.borderColor;
    this.state.ctx.lineWidth = 2;
    this.state.ctx.beginPath();
    this.state.ctx.moveTo(0, shapeAreaStartY);
    this.state.ctx.lineTo(this.state.virtualGameWidth, shapeAreaStartY);
    this.state.ctx.stroke();
  }

  private renderContainers(): void {
    if (!this.state.ctx) return;

    this.state.containers.forEach(container => {
      // Use proper constants
      const containerWidth = UI_CONSTANTS.containers.width;
      const containerHeight = UI_CONSTANTS.containers.height;
      const holeRadius = UI_CONSTANTS.containers.hole.radius;
      const holeCount = container.maxHoles;
      
      // Apply fade opacity for container animations (but not screws - they handle their own alpha)
      this.state.ctx!.save();
      this.state.ctx!.globalAlpha = container.fadeOpacity;
      
      // Render container background with colored border
      // Convert container center position to top-left corner for rectangle rendering
      const colorValue = SCREW_COLORS[container.color as keyof typeof SCREW_COLORS];
      const containerLeft = container.position.x - containerWidth / 2;
      const containerTop = container.position.y - containerHeight / 2;
      
      GeometryRenderer.renderRectangle(this.state.ctx!, {
        x: containerLeft,
        y: containerTop,
        width: containerWidth,
        height: containerHeight,
        fillColor: '#E5E5E5', // Light grey background
        strokeColor: colorValue, // Container color as border
        lineWidth: 3,
        cornerRadius: UI_CONSTANTS.containers.borderRadius
      });

      // Render individual holes
      const holeSpacing = (containerWidth - 8) / (holeCount + 1);
      for (let i = 0; i < holeCount; i++) {
        const holeX = containerLeft + 4 + holeSpacing * (i + 1);
        const holeY = containerTop + containerHeight / 2 + 5;
        const screwId = container.holes[i];
        const isOccupied = screwId !== null;
        
        // Render two-layer hole using shared renderer
        GeometryRenderer.renderTwoLayerHole(this.state.ctx!, {
          x: holeX,
          y: holeY,
          outerRadius: holeRadius,
          innerRadius: UI_CONSTANTS.containers.hole.innerRadius,
          innerFillColor: isOccupied ? '#2C3E50' : '#0A0A0A',
          innerStrokeColor: isOccupied ? '#E74C3C' : '#3C3C3C'
        });
        
        // If hole has a screw, render it using ScrewRenderer with smaller scale
        if (isOccupied && screwId) {
          const screw = this.state.allScrews.find(s => s.id === screwId);
          if (screw) {
            // Create a render context for this screw
            const screwRenderContext = createRenderContext(this.state.canvas!, 'game', { 
              debugMode: false,
              scale: this.state.canvasScale
            });
            
            // Render collected screw at smaller scale (about 60% of normal size to fit in container hole)
            // Pass container's fade opacity to make screw fade with container
            ScrewRenderer.renderCollectedScrew(screw, { x: holeX, y: holeY }, screwRenderContext, 0.6, container.fadeOpacity);
          }
        }
      }
      
      // Restore canvas state after applying fade opacity
      this.state.ctx!.restore();
    });
  }

  private renderHoldingHoles(): void {
    if (!this.state.ctx) return;

    this.state.holdingHoles.forEach(hole => {
      // Use proper constants
      const radius = UI_CONSTANTS.holdingHoles.radius;
      const innerRadius = UI_CONSTANTS.holdingHoles.innerRadius;
      const isFilled = hole.screwId !== null;
      
      // Render two-layer hole using shared renderer
      GeometryRenderer.renderTwoLayerHole(this.state.ctx!, {
        x: hole.position.x,
        y: hole.position.y,
        outerRadius: radius,
        innerRadius: innerRadius,
        innerFillColor: isFilled ? '#2C3E50' : '#0A0A0A',
        innerStrokeColor: isFilled ? '#E74C3C' : '#3C3C3C'
      });

      // If filled, render the actual screw using ScrewRenderer
      if (isFilled && hole.screwId) {
        const screw = this.state.allScrews.find(s => s.id === hole.screwId);
        if (screw) {
          // Create a render context for this screw
          const screwRenderContext = createRenderContext(this.state.canvas!, 'game', {
            debugMode: false,
            scale: this.state.canvasScale
          });
          
          // Render collected screw at smaller scale (about 75% of normal size to fit in holding hole)
          // Holding holes don't fade, so use full opacity
          ScrewRenderer.renderCollectedScrew(screw, hole.position, screwRenderContext, 0.75, 1);
        }
      }
    });
  }

  private renderBurstEffect(): void {
    if (!this.state.ctx || !this.systemCoordinator) return;

    // Get the GameState system and then the ContainerManager
    const gameState = this.systemCoordinator.getSystem<import('../GameState').GameState>('GameState');
    if (gameState) {
      const containerManager = gameState.getContainerManager();
      if (containerManager) {
        // Only log once to avoid spam
        if (DEBUG_CONFIG.logLevelCompletionEffects && !this.hasBurstEffectLogged) {
          // Check if burst effect is active using public method
          if (containerManager.isBurstEffectActive()) {
            DebugLogger.logConditional(DEBUG_CONFIG.logLevelCompletionEffects, '🎆 Rendering burst effect in GameRenderManager');
            this.hasBurstEffectLogged = true;
          }
        }
        containerManager.renderBurstEffect(this.state.ctx);
      }
    }
  }

  private renderShapesAndScrews(): void {
    if (!this.state.ctx || !this.state.canvas || !this.debugManager) return;

    const ctx = this.state.ctx; // Store reference for TypeScript
    const renderContext = createRenderContext(this.state.canvas, 'game', {
      debugMode: this.debugManager.isDebugMode(),
      scale: this.state.canvasScale
    });

    // Sort layers by depthIndex in descending order (higher depth = render first = behind)
    // This ensures new layers that fade in appear behind existing layers
    const sortedLayers = [...this.state.visibleLayers].sort((a, b) => b.depthIndex - a.depthIndex);
    
    // Render shapes and their screws together in proper layer order (back to front)
    sortedLayers.forEach(layer => {
      // Save canvas state before applying layer opacity
      ctx.save();
      
      // Apply layer fade opacity for smooth fade-in effect
      const fadeOpacity = layer.getFadeOpacity();
      ctx.globalAlpha = fadeOpacity;
      
      // Debug logging for fade-in verification
      if (fadeOpacity < 1.0) {
        DebugLogger.logLayer(`🎨 Rendering layer ${layer.id} (depth: ${layer.depthIndex}) with fade opacity: ${fadeOpacity.toFixed(3)}`);
      }
      
      const shapes = layer.getAllShapes();
      shapes.forEach(shape => {
        // First render the shape
        ShapeRenderer.renderShape(shape, renderContext);
        
        // Then immediately render all screws for this shape
        const shapeScrews = shape.getAllScrews();
        shapeScrews.forEach(screw => {
          ScrewRenderer.renderScrew(screw, renderContext);
        });
      });
      
      // Restore canvas state after rendering this layer
      ctx.restore();
    });

    // Render animating screws (screws that are being collected but removed from shapes)
    // Use the allScrews array to find screws that are being collected but no longer on shapes
    const animatingScrews = this.state.allScrews.filter(screw => 
      screw.isBeingCollected && !screw.isCollected && !screw.isInContainer
    );
    
    animatingScrews.forEach(screw => {
      // Render animating screws on top of HUD elements
      ScrewRenderer.renderScrew(screw, renderContext);
    });

    // Render transfer animations (screws moving from holding holes to containers)
    // These screws are being transferred but are no longer in holding holes
    // Note: During transfer, isInContainer might be true due to ownership transfer, but we still need to render them
    const transferringScrews = this.state.allScrews.filter(screw => 
      screw.isBeingTransferred && !screw.isCollected
    );
    
    // Debug logging for transfer rendering
    if (DEBUG_CONFIG.logScrewDebug) {
      // Check if any screws are transferring in the allScrews array
      const allTransferring = this.state.allScrews.filter(s => s.isBeingTransferred);
      const allBeingCollected = this.state.allScrews.filter(s => s.isBeingCollected);
      
      if (allTransferring.length > 0 || allBeingCollected.length > 0) {
        DebugLogger.logScrew(`🔍 Screw states in allScrews (${this.state.allScrews.length} total):`, {
          transferring: allTransferring.map(s => ({
            id: s.id,
            isBeingTransferred: s.isBeingTransferred,
            isCollected: s.isCollected,
            isInContainer: s.isInContainer,
            transferProgress: s.transferProgress,
            owner: s.owner,
            ownerType: s.ownerType
          })),
          beingCollected: allBeingCollected.map(s => ({
            id: s.id,
            isBeingCollected: s.isBeingCollected,
            isCollected: s.isCollected,
            isInContainer: s.isInContainer,
            owner: s.owner,
            ownerType: s.ownerType
          })),
          filteredTransferring: transferringScrews.length,
          filterCriteria: 'isBeingTransferred && !isCollected'
        });

        // Debug why transferring screws might be filtered out
        if (allTransferring.length > 0 && transferringScrews.length === 0) {
          DebugLogger.logScrew(`❌ RENDER FILTER ISSUE: ${allTransferring.length} transferring screws found but 0 passed filter!`);
          allTransferring.forEach(s => {
            DebugLogger.logScrew(`   Screw ${s.id}: isBeingTransferred=${s.isBeingTransferred}, isCollected=${s.isCollected}, isInContainer=${s.isInContainer}`);
            DebugLogger.logScrew(`   Filter result: ${s.isBeingTransferred && !s.isCollected}`);
          });
        }
      }

      if (transferringScrews.length > 0) {
        DebugLogger.logScrew(`🎨 Rendering ${transferringScrews.length} transferring screws on top of HUD:`,
          transferringScrews.map(s => ({
            id: s.id,
            isBeingTransferred: s.isBeingTransferred,
            transferProgress: s.transferProgress,
            position: s.position,
            startPos: s.transferStartPosition,
            targetPos: s.transferTargetPosition,
            owner: s.owner,
            ownerType: s.ownerType
          }))
        );
      }
    }
    
    transferringScrews.forEach(screw => {
      // Render transferring screws on top of HUD elements
      ScrewRenderer.renderScrew(screw, renderContext);
    });
  }

  private renderHUD(): void {
    if (!this.state.ctx || !this.gameStateManager) return;

    const gameState = this.gameStateManager.getGameState();
    
    // Use actual progress data from ProgressTracker
    const progressPercent = gameState.progressData.progress;
    
    // Calculate remaining screws based purely on ProgressTracker data (not individual screw states)
    // This ensures the count only changes when containers are removed, not during screw animations
    const totalScrews = gameState.progressData.totalScrews;
    const screwsCollectedFromRemovedContainers = gameState.progressData.screwsInContainer;
    const screwsRemaining = Math.max(0, totalScrews - screwsCollectedFromRemovedContainers);
    
    // Don't show 0 if we haven't received the actual screw count yet
    // This prevents showing "Screws remaining: 0" at level start before screws are generated
    const screwsText = totalScrews > 0 
      ? `Screws remaining: ${screwsRemaining}` 
      : 'Screws remaining: ...';

    // Update and render animated progress bar
    this.progressBar.setProgress(progressPercent);
    this.progressBar.update();
    this.progressBar.render(this.state.ctx);

    // Render screw count text
    const progressBarX = 20; // Match progress bar position
    
    this.state.ctx.fillStyle = '#FFFFFF';
    this.state.ctx.font = '14px Arial';
    this.state.ctx.textAlign = 'left';
    this.state.ctx.fillText(screwsText, progressBarX, this.PROGRESS_BAR_Y + this.PROGRESS_BAR_HEIGHT + this.LINE_SPACING);

    // Render level and score with better spacing
    this.state.ctx.fillText(`Level: ${gameState.currentLevel}`, progressBarX, this.PROGRESS_BAR_Y + this.PROGRESS_BAR_HEIGHT + (2 * this.LINE_SPACING));
    this.state.ctx.fillText(`Score: ${gameState.levelScore}`, progressBarX, this.PROGRESS_BAR_Y + this.PROGRESS_BAR_HEIGHT + (3 * this.LINE_SPACING));
    
    // Render containers and holding holes as part of HUD
    this.renderContainers();
    this.renderHoldingHoles();
  }

  private renderMenuButton(): void {
    if (!this.state.ctx) return;

    const buttonX = this.state.virtualGameWidth - 50;
    const buttonY = 15;
    const buttonSize = 30;

    // Render button background
    this.state.ctx.fillStyle = 'rgba(52, 73, 94, 0.8)';
    this.state.ctx.fillRect(buttonX, buttonY, buttonSize, buttonSize);

    // Render button border
    this.state.ctx.strokeStyle = '#BDC3C7';
    this.state.ctx.lineWidth = 2;
    this.state.ctx.strokeRect(buttonX, buttonY, buttonSize, buttonSize);

    // Render menu icon (three horizontal lines)
    this.state.ctx.strokeStyle = '#FFFFFF';
    this.state.ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const lineY = buttonY + 8 + i * 6;
      this.state.ctx.beginPath();
      this.state.ctx.moveTo(buttonX + 6, lineY);
      this.state.ctx.lineTo(buttonX + buttonSize - 6, lineY);
      this.state.ctx.stroke();
    }
  }

  private renderDebugInfo(): void {
    if (!this.state.ctx || !this.gameStateManager) return;

    const gameState = this.gameStateManager.getGameState();
    const gameStatus = gameState.gameOver
      ? 'Game over'
      : gameState.levelComplete
        ? 'Level complete'
        : gameState.gameStarted
          ? 'Running'
          : 'Ready';
    const panelWidth = 270;
    const panelHeight = 68;
    const panelX = this.state.virtualGameWidth - panelWidth - 10;
    const panelY = 100;

    // Render debug panel background
    this.state.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.state.ctx.fillRect(panelX, panelY, panelWidth, panelHeight);

    // Render debug info text
    this.state.ctx.fillStyle = '#FFFFFF';
    this.state.ctx.font = '12px monospace';
    this.state.ctx.textAlign = 'left';

    let debugY = panelY + 18;
    const debugLines = [
      `State: ${gameStatus}`,
      `Level: ${gameState.currentLevel} | Score: ${gameState.levelScore} (${gameState.totalScore} total)`,
      `Layers: ${this.state.visibleLayers.length} | Screws: ${this.state.allScrews.length} | ${gameState.progressData.progress.toFixed(1)}%`
    ];

    debugLines.forEach(line => {
      this.state.ctx!.fillText(line, panelX + 10, debugY);
      debugY += 17;
    });
  }

  private renderPulsingRedBorder(): void {
    if (!this.state.ctx) return;

    // Create pulsing effect
    const time = Date.now() * 0.005;
    const alpha = (Math.sin(time) + 1) / 2 * 0.5 + 0.2;

    this.state.ctx.strokeStyle = `rgba(231, 76, 60, ${alpha})`;
    this.state.ctx.lineWidth = 8;
    this.state.ctx.strokeRect(4, 4, this.state.virtualGameWidth - 8, this.state.virtualGameHeight - 8);
  }

  private renderMenuOverlay(): void {
    if (!this.state.ctx) return;

    // Semi-transparent overlay
    this.state.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    this.state.ctx.fillRect(0, 0, this.state.virtualGameWidth, this.state.virtualGameHeight);

    // Menu content
    this.state.ctx.fillStyle = '#FFFFFF';
    this.state.ctx.font = '32px Arial';
    this.state.ctx.textAlign = 'center';
    this.state.ctx.fillText('Game Paused', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 - 100);

    this.state.ctx.font = '24px Arial';
    this.state.ctx.fillText('Click/Tap anywhere or press SPACE to Resume', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 - 50);
    this.state.ctx.fillText('Press R to Restart', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2);
    this.state.ctx.fillText('Press ESC to Close Menu', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 50);
    
    // Show debug keys if in debug mode
    if (this.debugManager?.isDebugMode()) {
      this.state.ctx.font = '18px Arial';
      this.state.ctx.fillStyle = '#FFD700'; // Gold color for debug instructions
      this.state.ctx.fillText('Debug Mode: Press C to Complete Level', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 100);
      this.state.ctx.fillText('Press D to Toggle Debug, G for Game Over', this.state.virtualGameWidth / 2, this.state.virtualGameHeight / 2 + 125);
    }
  }

  cleanup(): void {
    this.state.canvas = null;
    this.state.ctx = null;
    this.state.visibleLayers = [];
    this.state.containers = [];
    this.state.holdingHoles = [];
    this.state.allScrews = [];
  }
}
