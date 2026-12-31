'use client';

import React, { useRef, useEffect, useState } from 'react';
import type { SaveLoadManager } from '@/game/core/managers/SaveLoadManager';
import { SystemCoordinator } from '@/game/core/SystemCoordinator';
import { EventFlowValidator } from '@/game/core/EventFlowValidator';
import { GameEvent } from '@/game/events/EventTypes';
import { getTotalLayersForLevel, DEBUG_CONFIG } from '@/shared/utils/Constants';
import { Icon } from '@/components/Icon';
import { importProgress } from '@/game/saves/importProgress';
import { GameAudio } from '@/game/audio/GameAudio';
import { bindGameAudio } from '@/game/audio/bindGameAudio';
import { useAudioSettings } from './AudioControls';
import { GameScreens } from './GameScreens';
import './game.css';
import { initializePolyDecomp } from '@/game/utils/PhysicsInit';
import { DebugUtils } from '@/shared/utils/DebugUtils';
import { GAME_OVERLAY_COLORS } from '@/shared/rendering/styles/ColorTheme';
import { GameStore, useGameManagerState } from './gameStore';

declare global {
  interface Window {
    render_game_to_text?: () => string;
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
  const mixer = useRef<GameAudio | null>(null);
  const { settings, update, refreshAudio } = useAudioSettings();
  const [store] = useState(() => new GameStore());
  const ui = useGameManagerState(store);
  const [saves, setSaves] = useState<SaveLoadManager | null>(null);
  const debugMode = ui.debugMode;
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null);
  const [eventStats, setEventStats] = useState<{
    totalEvents: number;
    eventsByType: Record<string, number>;
    eventsBySources: Record<string, number>;
    recentEvents: GameEvent[];
  } | null>(null);
  
  const [countdown, setCountdown] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    initializePolyDecomp();
    const coordinator = new SystemCoordinator();
    coordinatorRef.current = coordinator;
    const bus = coordinator.getEventBus();
    const audio = new GameAudio();
    mixer.current = audio;
    let unbindAudio: (() => void) | undefined;
    const validator = new EventFlowValidator(bus);
    let disposed = false;
    let initializing = false;
    let validationTimer: number | undefined;
    let hintTimer: number | undefined;
    const landscape = window.matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 530px)');
    const pauseIfHidden = () => {
      const manager = coordinator.getGameManager();
      if (landscape.matches || document.hidden) {
        audio.stopEffects();
        audio.setPlaying(false);
        if (manager && !manager.getState().paused) manager.togglePause();
      }
    };
    document.addEventListener('visibilitychange', pauseIfHidden);
    landscape.addEventListener('change', pauseIfHidden);
    const resize = () => {
      if (landscape.matches) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const density = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(rect.width * density);
      const height = Math.round(rect.height * density);
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      coordinator.updateCanvasSize();
    };
    const observer = new ResizeObserver(resize);
    const hint = bus.subscribe('screw:blocked:clicked', () => {
      setBlocked(true);
      window.clearTimeout(hintTimer);
      hintTimer = window.setTimeout(() => setBlocked(false), 1600);
    });
    const initialize = async () => {
      if (disposed) return;
      try {
        await importProgress();
        if (disposed) return;
        refreshAudio();
        resize();
        validator.startMonitoring();
        validator.testEventEmission();
        initializing = true;
        await coordinator.initialize(canvas);
        if (disposed) return;
        observer.observe(canvas);
        coordinator.start();
        store.attach(bus, () => coordinator.getGameManager());
        unbindAudio = bindGameAudio(bus, audio);
        window.render_game_to_text = () => coordinator.getGameManager()?.describeBoard() ?? '{}';
        setSaves(coordinator.getGameState()!.getSaveManager());
        validationTimer = window.setTimeout(() => {
          validator.validateEventFlow();
          setEventStats(validator.getEventStats());
        }, 1000);
        if (DEBUG_CONFIG.logDebugUtilities) {
          DebugUtils.setupDebugKeyListener(() => coordinator.getLayerManager()?.getAllShapes() ?? []);
        }
      } catch (error) {
        if (!disposed) {
          console.error('Game initialization failed', error);
          setFailed(true);
        }
      } finally {
        initializing = false;
        if (disposed) coordinator.destroy();
      }
    };
    queueMicrotask(initialize);
    return () => {
      disposed = true;
      delete window.render_game_to_text;
      document.removeEventListener('visibilitychange', pauseIfHidden);
      landscape.removeEventListener('change', pauseIfHidden);
      observer.disconnect();
      window.clearTimeout(validationTimer);
      window.clearTimeout(hintTimer);
      bus.unsubscribe(hint);
      unbindAudio?.();
      audio.dispose();
      mixer.current = null;
      DebugUtils.cleanupDebugListeners();
      store.detach();
      validator.stopMonitoring();
      if (!initializing) coordinator.destroy();
      coordinatorRef.current = null;
    };
  }, [store, refreshAudio]);

  useEffect(() => {
    mixer.current?.setVolumes(settings.musicMuted ? 0 : settings.music, settings.effectsMuted ? 0 : settings.effects);
  }, [settings]);

  useEffect(() => {
    if (!ui.holdingHolesFull || ui.paused || ui.gameOver) return;
    const refresh = () => setCountdown(coordinatorRef.current?.getGameManager()?.countdownSeconds() ?? null);
    const timer = window.setInterval(refresh, 100);
    return () => window.clearInterval(timer);
  }, [ui.holdingHolesFull, ui.paused, ui.gameOver]);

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
            gameOverTimer: gameManager.countdownSeconds()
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

  const manager = () => coordinatorRef.current?.getGameManager();
  return (
    <div className={`game-canvas-container ${className}`}>
      <div className="game-board">
        <canvas ref={canvasRef} tabIndex={ui.gameStarted && !ui.paused && !ui.levelWon && !ui.levelComplete ? 0 : -1}
          aria-label="Puzzle board. Use arrow keys to cycle through exposed screws and Enter to remove one." />
        {!saves ? (
          <div className="game-sheet" role="status">
            {failed ? <div>Couldn’t start the game. <button className="ui-button" onClick={() => location.reload()}>Reload</button></div> : 'Preparing the board…'}
          </div>
        ) : (
          <GameScreens
            ui={ui}
            saves={saves}
            audio={settings}
            onAudioChange={update}
            onPreview={playing => {
              const audio = mixer.current;
              if (playing) audio?.unlock();
              else audio?.stopEffects();
              audio?.setPlaying(playing);
            }}
            onTestEffect={() => mixer.current?.play('tray')}
            onRestore={() => {
              manager()?.startGame();
              manager()?.togglePause();
            }}
            blocked={blocked}
            countdown={countdown}
            onPlay={() => manager()?.startGame()}
            onRetry={() => manager()?.restart()}
            onPause={() => manager()?.togglePause()}
            onNext={() => manager()?.nextLevel()}
            onDebug={() => manager()?.toggleDebug()}
          />
        )}
      </div>
      <div className="rotation-notice">
        <Icon name="rotate" size={40} />
        <p>Rotate your phone to portrait to play.</p>
      </div>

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
