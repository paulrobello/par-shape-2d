'use client';

import React, { useCallback, useSyncExternalStore } from 'react';
import { EditorManager } from '@/editor/core/EditorManager';
import { EditorTheme } from '@/editor/utils/theme';

interface SimulationControlsProps {
  editorManager: EditorManager | null;
  theme: EditorTheme;
}

const PlayIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 5 11 7-11 7V5Z" /></svg>
);

const PauseIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5v14M16 5v14" /></svg>
);

const ResetIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v6h6" /></svg>
);

const DebugIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></svg>
);

export const SimulationControls: React.FC<SimulationControlsProps> = ({ editorManager }) => {
  const subscribeEditorState = useCallback(
    (listener: () => void) => editorManager?.getEditorState().onStateChange(listener) ?? (() => {}),
    [editorManager],
  );
  const getState = useCallback(() => editorManager?.getEditorState().getState(), [editorManager]);
  const isSimulating = useSyncExternalStore(subscribeEditorState, () => getState()?.simulationRunning ?? false, () => false);
  const isPaused = useSyncExternalStore(subscribeEditorState, () => getState()?.simulationPaused ?? false, () => false);
  const debugMode = useSyncExternalStore(subscribeEditorState, () => getState()?.debugMode ?? false, () => false);
  const hasShape = useSyncExternalStore(subscribeEditorState, () => !!getState()?.currentShape, () => false);

  const handleToggleSimulation = useCallback(async () => {
    if (!editorManager || !hasShape) return;
    const eventBus = editorManager.getPhysicsSimulator()['eventBus'];
    if (!isSimulating) {
      const shapeId = editorManager.getEditorState().getCurrentShapeId();
      if (!shapeId) return;
      await eventBus.emit({ type: 'editor:physics:start:requested', payload: { shapeId } });
      return;
    }
    await eventBus.emit({ type: 'editor:physics:pause:requested', payload: {} });
  }, [editorManager, hasShape, isSimulating]);

  const handleResetSimulation = useCallback(async () => {
    if (!editorManager) return;
    await editorManager.getPhysicsSimulator()['eventBus'].emit({ type: 'editor:physics:reset:requested', payload: {} });
  }, [editorManager]);

  const handleToggleDebug = useCallback(async () => {
    if (!editorManager) return;
    await editorManager.getPhysicsSimulator()['eventBus'].emit({ type: 'editor:physics:debug:toggled', payload: { enabled: !debugMode } });
  }, [editorManager, debugMode]);

  const actionLabel = !isSimulating ? 'Run' : isPaused ? 'Resume' : 'Pause';

  return (
    <div className="simulation-controls">
      <button className="ui-button primary" onClick={handleToggleSimulation} disabled={!hasShape} title={!hasShape ? 'Draw or open a shape first' : actionLabel}>
        {isSimulating && !isPaused ? <PauseIcon /> : <PlayIcon />}<span>{actionLabel}</span>
      </button>
      <button className="ui-button" onClick={handleResetSimulation} disabled={!isSimulating} aria-label="Reset simulation" title="Reset simulation">
        <ResetIcon />
      </button>
      <button className="ui-button" onClick={handleToggleDebug} aria-pressed={debugMode} aria-label="Toggle debug visualization" title="Toggle debug visualization">
        <DebugIcon />
      </button>
    </div>
  );
};
