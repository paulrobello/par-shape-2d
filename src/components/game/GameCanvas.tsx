'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { SystemCoordinator } from '@/game/core/SystemCoordinator';
import { EventFlowValidator } from '@/game/core/EventFlowValidator';
import { GameEvent } from '@/game/events/EventTypes';
import { GAME_CONFIG, getTotalLayersForLevel, DEBUG_CONFIG, UI_CONSTANTS } from '@/shared/utils/Constants';
import { DeviceDetection } from '@/game/utils/DeviceDetection';
import { initializePolyDecomp } from '@/game/utils/PhysicsInit';
import { DebugUtils } from '@/shared/utils/DebugUtils';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import { getInlineButtonStyle } from '@/shared/styles/ButtonStyles';
import { GAME_OVERLAY_COLORS, hexToRgba } from '@/shared/rendering/styles/ColorTheme';
import { GameStore, useGameManagerState } from './gameStore';

// Type guard for Visual Viewport API support
function hasVisualViewport(window: Window): window is Window & { visualViewport: VisualViewport } {
  return 'visualViewport' in window && window.visualViewport !== undefined;
}

// Function to get actual visible viewport dimensions, accounting for mobile browser UI
function getActualViewportDimensions(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: GAME_CONFIG.canvas.width, height: GAME_CONFIG.canvas.height };
  }

  // On mobile, try to use the Visual Viewport API for more accurate dimensions
  if (hasVisualViewport(window)) {
    return { 
      width: window.visualViewport.width, 
      height: window.visualViewport.height 
    };
  }

  return { width: window.innerWidth, height: window.innerHeight};
}

// Responsive canvas sizing function
function getResponsiveCanvasSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: GAME_CONFIG.canvas.width, height: GAME_CONFIG.canvas.height };
  }
  
  const { width: viewportWidth, height: viewportHeight } = getActualViewportDimensions();
  
  // Use proper device detection instead of viewport dimensions
  if (DeviceDetection.isMobileDevice()) {
    // Mobile/Tablet: Use CSS viewport units which CSS will override anyway
    DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Mobile device detected:`, DeviceDetection.getDeviceInfo());
    DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Mobile viewport: ${viewportWidth}x${viewportHeight}`);
    
    // Set canvas internal resolution to match CSS viewport dimensions
    // CSS will override the display size to 100vw/100vh anyway
    return {
      width: Math.floor(viewportWidth),
      height: Math.floor(viewportHeight)
    };
  } else {
    // Desktop: Scale to fit nicely in viewport while maintaining aspect ratio
    DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Desktop device detected:`, DeviceDetection.getDeviceInfo());
    const originalAspectRatio = GAME_CONFIG.canvas.width / GAME_CONFIG.canvas.height;
    const maxWidth = viewportWidth * 0.9;
    const maxHeight = viewportHeight * 0.9;
    
    // Calculate dimensions that maintain aspect ratio and fit within constraints
    let canvasWidth = Math.min(GAME_CONFIG.canvas.width * 1.2, maxWidth);
    let canvasHeight = canvasWidth / originalAspectRatio;
    
    if (canvasHeight > maxHeight) {
      canvasHeight = maxHeight;
      canvasWidth = canvasHeight * originalAspectRatio;
    }
    
    return {
      width: Math.round(canvasWidth),
      height: Math.round(canvasHeight)
    };
  }
}

interface GameCanvasProps {
  className?: string;
}

interface DebugInfo {
  layersGenerated: number;
  totalLayers: number;
  activeLayers: number;
  visibleLayers: number;
  activeShapes: number;
  activeScrews: number;
  physicsBodies: number;
  gameOverTimer: number | null;
  layerDetails?: Array<{
    id: string;
    index: number;
    depthIndex: number;
    colorIndex: number;
    shapeCount: number;
    isGenerated: boolean;
    tint: string;
    isVisible: boolean;
  }>;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coordinatorRef = useRef<SystemCoordinator | null>(null);
  // Single source of truth for game UI state (ARC-009/ARC-022). The store
  // subscribes to the coordinator-owned EventBus and exposes a snapshot via
  // useSyncExternalStore, replacing the 200ms poll and keyboard read-back.
  // Created once per instance via a lazy useState initializer; the manager
  // accessor is bound at attach() time inside the init effect (no React ref
  // is read during render, satisfying react-hooks/refs).
  const [store] = useState(() => new GameStore());
  const ui = useGameManagerState(store);
  const [isInitialized, setIsInitialized] = useState(false);
  const debugMode = ui.debugMode;
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null);
  const showStartScreen = !ui.everStarted;
  const [eventStats, setEventStats] = useState<{
    totalEvents: number;
    eventsByType: Record<string, number>;
    eventsBySources: Record<string, number>;
    recentEvents: GameEvent[];
  } | null>(null);
  
  // Button hover states for polished interactions
  const [buttonHoverStates, setButtonHoverStates] = useState({
    start: false,
    restart: false,
    debug: false,
  });
  
  const handleRestart = useCallback(() => {
    if (coordinatorRef.current) {
      const gameManager = coordinatorRef.current.getGameManager();
      if (gameManager) {
        gameManager.restart();
        DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, 'Game restarted through GameManager restart logic');
      }
    }
  }, []);

  const handleStart = useCallback(() => {
    if (coordinatorRef.current) {
      const gameManager = coordinatorRef.current.getGameManager();

      if (gameManager) {
        const managerState = gameManager.getState();

        // If game is over, perform restart instead
        if (managerState.gameOver) {
          DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, 'Game is over, performing restart instead of start');
          handleRestart();
        } else {
          // Start screen visibility is now derived from `ui.everStarted`
          // (latching), driven by the game:started event via the store.
          gameManager.startGame();
          DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, 'Game started through event system');
        }
      }
    }
  }, [handleRestart]);

  useEffect(() => {
    // Initialize poly-decomp for Matter.js Bodies.fromVertices support
    initializePolyDecomp();
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Set responsive canvas size
    const { width, height } = getResponsiveCanvasSize();
    
    // Set canvas internal resolution
    canvas.width = width;
    canvas.height = height;
    
    // On mobile, don't set explicit CSS sizes - let the CSS viewport units handle it
    if (DeviceDetection.isMobileDevice()) {
      DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Mobile: Canvas internal=${width}x${height}, letting CSS handle display size with viewport units`);
    } else {
      // Desktop: Set explicit sizes
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, `Desktop: Canvas initialized: Internal=${width}x${height}, CSS=${canvas.style.width}x${canvas.style.height}`);
    }
    
    // Initialize system coordinator
    const coordinator = new SystemCoordinator();
    coordinatorRef.current = coordinator;

    // Event flow validator uses the coordinator-owned bus (ARC-006)
    const eventFlowValidator = new EventFlowValidator(coordinator.getEventBus());

    const initializeSystems = async () => {
      try {
        // Start event monitoring for debugging
        eventFlowValidator.startMonitoring();
        eventFlowValidator.testEventEmission();

        await coordinator.initialize(canvas);
        coordinator.updateCanvasSize();
        setIsInitialized(true);
        DebugLogger.logConditional(DEBUG_CONFIG.logSystemLifecycle, 'Event-driven systems initialized successfully');

        // Start the coordinator
        coordinator.start();

        // Wire the UI store to the coordinator's EventBus so React state
        // derives from game events instead of polling. The manager accessor
        // closes over the local coordinator (alive for the component's life).
        store.attach(coordinator.getEventBus(), () => coordinator.getGameManager());

        // Note: Removed auto-start functionality - user must click to begin

        // Validate event flow
        setTimeout(() => {
          const validation = eventFlowValidator.validateEventFlow();
          DebugLogger.logEvent('Event flow validation:', validation);
          setEventStats(eventFlowValidator.getEventStats());
        }, 1000);

        // Set up debug key listener for position dumping
        DebugUtils.setupDebugKeyListener(() => {
          const layerManager = coordinator.getLayerManager();
          if (layerManager) {
            return layerManager.getAllShapes();
          }
          return [];
        });

      } catch (error) {
        console.error('Failed to initialize event-driven systems:', error);
      }
    };

    initializeSystems();

    // Cleanup
    return () => {
      store.detach();
      eventFlowValidator.stopMonitoring();
      if (coordinatorRef.current) {
        coordinatorRef.current.destroy();
        coordinatorRef.current = null;
      }
    };
  }, [handleStart, store]);

  // Apply debug mode class to body for CSS overflow control
  useEffect(() => {
    if (debugMode) {
      document.body.classList.add('debug-mode');
    } else {
      document.body.classList.remove('debug-mode');
    }
    
    // Cleanup on unmount
    return () => {
      document.body.classList.remove('debug-mode');
    };
  }, [debugMode]);

  // Update debug info regularly when debug mode is enabled
  useEffect(() => {
    if (!debugMode || !coordinatorRef.current) return;

    const updateDebugInfo = () => {
      if (coordinatorRef.current) {
        const gameManager = coordinatorRef.current.getGameManager();
        const layerManager = coordinatorRef.current.getLayerManager();
        const screwManager = coordinatorRef.current.getScrewManager();
        const physicsWorld = coordinatorRef.current.getPhysicsWorld();
        const gameState = coordinatorRef.current.getGameState();
        
        if (gameManager && layerManager && screwManager && physicsWorld && gameState) {
          // Get actual data from systems
          const allLayers = layerManager.getLayers();
          const allScrews = screwManager.getAllScrews();
          const physicsStats = physicsWorld.getStats();
          
          // Calculate shape count across all layers
          const activeShapes = allLayers.reduce((total, layer) => {
            return total + layer.getAllShapes().length;
          }, 0);
          
          // Calculate active (non-collected) screws
          const activeScrews = allScrews.filter(screw => !screw.isCollected).length;
          
          // Get visible layers count and current level
          const visibleLayers = layerManager.getVisibleLayers().length;
          const currentLevel = gameState.getState().currentLevel;
          
          setDebugInfo({
            layersGenerated: allLayers.length,
            totalLayers: getTotalLayersForLevel(currentLevel),
            activeLayers: allLayers.length,
            visibleLayers: visibleLayers,
            activeShapes: activeShapes,
            activeScrews: activeScrews,
            physicsBodies: physicsStats.bodyCount,
            gameOverTimer: null
          });
        }
      }
    };

    // Update immediately
    updateDebugInfo();

    // Update every 100ms when debug mode is on
    const interval = setInterval(updateDebugInfo, 100);

    return () => clearInterval(interval);
  }, [debugMode]);

  // Handle window resize and viewport changes for responsive canvas
  useEffect(() => {
    const handleResize = () => {
      if (coordinatorRef.current && canvasRef.current) {
        const { width, height } = getResponsiveCanvasSize();
        const canvas = canvasRef.current;
        
        // Set canvas internal resolution
        canvas.width = width;
        canvas.height = height;
        
        // On mobile, don't set explicit CSS sizes - let the CSS viewport units handle it
        if (DeviceDetection.isMobileDevice()) {
          DebugLogger.logConditional(DEBUG_CONFIG.logBoundsOperations, `Mobile resize: Canvas internal=${width}x${height}, letting CSS handle display size with viewport units`);
        } else {
          // Desktop: Set explicit sizes
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;
          DebugLogger.logConditional(DEBUG_CONFIG.logBoundsOperations, `Desktop resize: Canvas resized to: Internal=${width}x${height}, CSS=${canvas.style.width}x${canvas.style.height}`);
        }
        
        coordinatorRef.current.updateCanvasSize();
      }
    };

    // Handle regular window resize events
    window.addEventListener('resize', handleResize);

    // Handle Visual Viewport API changes (iOS Safari toolbar show/hide)
    if (hasVisualViewport(window)) {
      const handleViewportChange = () => {
        DebugLogger.logConditional(DEBUG_CONFIG.logBoundsOperations, 'Visual viewport changed, triggering canvas resize');
        handleResize();
      };

      window.visualViewport.addEventListener('resize', handleViewportChange);
      window.visualViewport.addEventListener('scroll', handleViewportChange);
      
      return () => {
        window.removeEventListener('resize', handleResize);
        if (hasVisualViewport(window)) {
          window.visualViewport.removeEventListener('resize', handleViewportChange);
          window.visualViewport.removeEventListener('scroll', handleViewportChange);
        }
      };
    }

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleDebug = () => {
    if (coordinatorRef.current) {
      const gameManager = coordinatorRef.current.getGameManager();
      if (gameManager) {
        // toggleDebug() emits debug:mode:toggled; the store catches it and
        // updates ui.debugMode reactively, so no manual setState is needed.
        gameManager.toggleDebug();
      }
    }
  };



  return (
    <div className={`game-canvas-container ${className} ${debugMode ? 'debug-mode' : ''}`} style={{
      width: '100%',
      height: '100%',
      maxWidth: '100vw',
      maxHeight: '100vh',
      overflow: debugMode ? 'visible' : 'hidden', // Allow overflow when debug mode is enabled
      position: 'relative'
    }}>
      <div style={{ 
        position: 'relative', 
        width: '100%', 
        height: '100%',
        padding: 0, 
        margin: 0 
      }}>
        <canvas
          ref={canvasRef}
          className="md:border-2 md:border-solid md:border-[#34495E] md:rounded-lg"
          style={{
            backgroundColor: GAME_OVERLAY_COLORS.surface,
            cursor: 'pointer',
            display: 'block',
            margin: '0 auto', // Center horizontally on desktop
            padding: 0,
            touchAction: 'none', // Prevent default touch behaviors
            // Don't set width/height here as we handle it in JavaScript
            // to ensure canvas internal size matches CSS size for accurate touch coordinates
          }}
        />
        
        {/* Start Screen Overlay */}
        {showStartScreen && isInitialized && (
          <div 
            onClick={handleStart}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: hexToRgba(GAME_OVERLAY_COLORS.surface, 0.95),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              cursor: 'pointer',
              padding: '20px',
              zIndex: UI_CONSTANTS.zIndex.startScreenOverlay
            }}
          >
            <div style={{
              textAlign: 'center',
              color: GAME_OVERLAY_COLORS.textPrimary,
              maxWidth: '600px',
              width: '100%'
            }}>
              <h1 style={{
                fontSize: 'clamp(32px, 8vw, 48px)',
                fontWeight: 'bold',
                marginBottom: '20px',
                color: GAME_OVERLAY_COLORS.titleAccent,
                textShadow: `2px 2px 4px ${hexToRgba('#000000', 0.5)}`
              }}>
                PAR Shape 2D
              </h1>
              
              <div style={{
                fontSize: 'clamp(16px, 4vw, 20px)',
                marginBottom: '30px',
                lineHeight: '1.6',
                color: GAME_OVERLAY_COLORS.textSecondary
              }}>
                <p style={{ marginBottom: '15px', fontWeight: 'bold' }}>
                  🎯 <strong>Objective:</strong> Remove screws to clear all container boxes
                </p>
                <p style={{ marginBottom: '10px' }}>
                  🔧 Tap screws to remove them from shapes
                </p>
                <p style={{ marginBottom: '10px' }}>
                  🎨 Screws fly to matching colored containers
                </p>
                <p style={{ marginBottom: '10px' }}>
                  ⚠️ Blocked screws will shake - remove blocking shapes first
                </p>
                <p>
                  🏆 Fill all containers to complete the level
                </p>
              </div>
              
              <div style={{
                fontSize: 'clamp(18px, 5vw, 24px)',
                fontWeight: 'bold',
                color: GAME_OVERLAY_COLORS.successAccent,
                marginTop: '40px',
                padding: '15px 30px',
                border: `2px solid ${GAME_OVERLAY_COLORS.successAccent}`,
                borderRadius: '12px',
                backgroundColor: hexToRgba(GAME_OVERLAY_COLORS.successAccent, 0.1),
                animation: 'pulse 2s infinite'
              }}>
                🎮 Click anywhere to start!
              </div>
            </div>
          </div>
        )}
      </div>
      
      
      {/* Game Controls */}
      <div className="hidden md:flex" style={{ 
        marginTop: '10px',
        textAlign: 'center',
        gap: '15px',
        justifyContent: 'center',
        flexWrap: 'wrap',
        padding: '0 20px'
      }}>
        <button
          onClick={handleStart}
          onMouseEnter={() => setButtonHoverStates(prev => ({ ...prev, start: true }))}
          onMouseLeave={() => setButtonHoverStates(prev => ({ ...prev, start: false }))}
          style={getInlineButtonStyle(
            { variant: 'success', size: 'medium' },
            buttonHoverStates.start ? 'hover' : 'normal'
          )}
        >
          🎮 Start
        </button>
        
        <button
          onClick={handleRestart}
          onMouseEnter={() => setButtonHoverStates(prev => ({ ...prev, restart: true }))}
          onMouseLeave={() => setButtonHoverStates(prev => ({ ...prev, restart: false }))}
          style={getInlineButtonStyle(
            { variant: 'danger', size: 'medium' },
            buttonHoverStates.restart ? 'hover' : 'normal'
          )}
        >
          🔄 Restart
        </button>
        
        <button
          onClick={toggleDebug}
          onMouseEnter={() => setButtonHoverStates(prev => ({ ...prev, debug: true }))}
          onMouseLeave={() => setButtonHoverStates(prev => ({ ...prev, debug: false }))}
          style={getInlineButtonStyle(
            { variant: debugMode ? 'warning' : 'secondary', size: 'medium', active: debugMode },
            buttonHoverStates.debug ? 'hover' : 'normal'
          )}
        >
          🔍 Debug: {debugMode ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* System Status Display - Only show when not initialized */}
      {!isInitialized && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: GAME_OVERLAY_COLORS.dangerAccent,
          fontSize: '18px',
          fontWeight: 'bold',
          textAlign: 'center',
          zIndex: UI_CONSTANTS.zIndex.initializingStatus
        }}>
          <p>⏳ Initializing game systems...</p>
        </div>
      )}

      {/* Debug Info Panel */}
      {debugMode && debugInfo && (
        <div style={{
          marginTop: '20px',
          textAlign: 'center',
          backgroundColor: GAME_OVERLAY_COLORS.surface,
          padding: '15px',
          borderRadius: '8px',
          maxWidth: '800px',
          margin: '20px auto',
        }}>
          <h3 style={{ color: GAME_OVERLAY_COLORS.textPrimary, marginBottom: '15px', fontSize: '16px' }}>
            Event-Driven Debug Information
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
            textAlign: 'left',
          }}>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Layers Generated:</strong> {debugInfo.layersGenerated}/{debugInfo.totalLayers}
            </div>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Active Layers:</strong> {debugInfo.activeLayers}
            </div>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Visible Layers:</strong> {debugInfo.visibleLayers}
            </div>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Active Shapes:</strong> {debugInfo.activeShapes}
            </div>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Active Screws:</strong> {debugInfo.activeScrews}
            </div>
            <div style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '14px' }}>
              <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Physics Bodies:</strong> {debugInfo.physicsBodies}
            </div>
            {debugInfo.gameOverTimer !== null && (
              <div style={{ color: GAME_OVERLAY_COLORS.dangerAccent, fontSize: '14px', fontWeight: 'bold' }}>
                <strong style={{ color: GAME_OVERLAY_COLORS.textPrimary }}>Game Over in:</strong> {debugInfo.gameOverTimer}s
              </div>
            )}
          </div>
        </div>
      )}

      {/* Event Flow Debug Info */}
      {debugMode && eventStats && (
        <div style={{
          marginTop: '20px',
          textAlign: 'center',
          backgroundColor: GAME_OVERLAY_COLORS.surface,
          padding: '15px',
          borderRadius: '8px',
          maxWidth: '800px',
          margin: '20px auto',
        }}>
          <h3 style={{ color: GAME_OVERLAY_COLORS.textPrimary, marginBottom: '15px', fontSize: '16px' }}>
            Event Flow Statistics ({eventStats.totalEvents} total events)
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '15px',
            textAlign: 'left',
          }}>
            <div>
              <h4 style={{ color: GAME_OVERLAY_COLORS.warningAccent, marginBottom: '10px', fontSize: '14px' }}>Events by Type:</h4>
              {Object.entries(eventStats.eventsByType).map(([type, count]: [string, unknown]) => (
                <div key={type} style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '12px' }}>
                  {type}: {String(count)}
                </div>
              ))}
            </div>
            <div>
              <h4 style={{ color: GAME_OVERLAY_COLORS.warningAccentStrong, marginBottom: '10px', fontSize: '14px' }}>Events by Source:</h4>
              {Object.entries(eventStats.eventsBySources).map(([source, count]: [string, unknown]) => (
                <div key={source} style={{ color: GAME_OVERLAY_COLORS.textMuted, fontSize: '12px' }}>
                  {source}: {String(count)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
