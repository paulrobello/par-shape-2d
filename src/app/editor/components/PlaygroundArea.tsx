'use client';

import React, { useEffect, useCallback } from 'react';
import { EditorManager } from '@/editor/core/EditorManager';

interface PlaygroundAreaProps {
  editorManager: EditorManager | null;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export const PlaygroundArea: React.FC<PlaygroundAreaProps> = ({ 
  editorManager, 
  canvasRef 
}) => {
  const getCanvasPoint = useCallback((event: PointerEvent): { x: number; y: number } | null => {
    if (!editorManager || !canvasRef.current) return null;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // Pointer coordinates are CSS pixels. Scale them to the canvas's logical
    // coordinate space so transformed or high-DPI canvases remain accurate.
    return {
      x: (event.clientX - rect.left) * (canvas.width / (window.devicePixelRatio || 1)) / rect.width,
      y: (event.clientY - rect.top) * (canvas.height / (window.devicePixelRatio || 1)) / rect.height,
    };
  }, [editorManager, canvasRef]);

  const handleCanvasPointerDown = useCallback((event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const point = getCanvasPoint(event);
    if (!point || !canvasRef.current) return;
    canvasRef.current.setPointerCapture(event.pointerId);
    editorManager?.handleCanvasClick(point.x, point.y);
  }, [editorManager, canvasRef, getCanvasPoint]);

  const handleCanvasPointerMove = useCallback((event: PointerEvent) => {
    const point = getCanvasPoint(event);
    if (point) editorManager?.handleCanvasMouseMove(point.x, point.y);
  }, [editorManager, getCanvasPoint]);

  const handleCanvasPointerUp = useCallback((event: PointerEvent) => {
    const point = getCanvasPoint(event);
    if (point) editorManager?.handleCanvasMouseUp(point.x, point.y);
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) {
      canvasRef.current.releasePointerCapture(event.pointerId);
    }
  }, [editorManager, canvasRef, getCanvasPoint]);

  const handleCanvasPointerCancel = useCallback((event: PointerEvent) => {
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) {
      canvasRef.current.releasePointerCapture(event.pointerId);
    }
    editorManager?.handleCanvasPointerCancel();
  }, [editorManager, canvasRef]);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!editorManager || event.defaultPrevented || document.querySelector('dialog[open]')) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable)) {
      return;
    }
    editorManager.handleCanvasKeyDown(event.key);
    if (event.key === 'Escape') event.preventDefault();
  }, [editorManager]);

  const handleCanvasWheel = useCallback((event: WheelEvent) => {
    if (!editorManager?.getDrawingToolManager().isDrawing() || event.ctrlKey) return;
    // Prevent default scroll behavior
    event.preventDefault();
    
    // Pass the deltaY value to the editor manager
    editorManager.handleCanvasWheel(event.deltaY);
  }, [editorManager]);


  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;

    // Native DOM listeners. The handlers are typed as native events (the canvas
    // is managed via a ref rather than React props), so no SyntheticEvent
    // coercion is needed and currentTarget/clientX/clientY/deltaY are real.
    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    canvas.addEventListener('pointermove', handleCanvasPointerMove);
    canvas.addEventListener('pointerup', handleCanvasPointerUp);
    canvas.addEventListener('pointercancel', handleCanvasPointerCancel);
    canvas.addEventListener('wheel', handleCanvasWheel, { passive: false }); // passive: false allows preventDefault

    // Add keyboard listener to window (canvas can't capture key events)
    window.addEventListener('keydown', handleKeyDown);

    const tools = editorManager?.getDrawingToolManager();
    const updateCursor = () => {
      canvas.style.cursor = tools?.getActiveTool()?.getConfig().cursor || 'default';
    };
    updateCursor();
    const unsubscribe = tools?.subscribeToEvent('editor:tool:selected', updateCursor);

    return () => {
      unsubscribe?.();
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      canvas.removeEventListener('pointermove', handleCanvasPointerMove);
      canvas.removeEventListener('pointerup', handleCanvasPointerUp);
      canvas.removeEventListener('pointercancel', handleCanvasPointerCancel);
      canvas.removeEventListener('wheel', handleCanvasWheel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleCanvasPointerDown, handleCanvasPointerMove, handleCanvasPointerUp, handleCanvasPointerCancel, handleKeyDown, handleCanvasWheel, canvasRef, editorManager]);

  return null;
};
