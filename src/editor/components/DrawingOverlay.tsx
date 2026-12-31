'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { Icon } from '@/components/Icon';
import { PolygonTool } from '../drawing/tools/PolygonTool';
import { DrawingToolManager } from '../systems/DrawingToolManager';

interface DrawingOverlayProps {
  drawingToolManager: DrawingToolManager;
  hasShape: boolean;
  simulating: boolean;
}

export function DrawingOverlay({ drawingToolManager: tools, hasShape, simulating }: DrawingOverlayProps) {
  const subscribe = useCallback((listener: () => void) => {
    const off = (['editor:tool:selected', 'editor:drawing:state:changed', 'editor:drawing:cancelled',
      'editor:drawing:completed'] as const).map(event => tools.subscribeToEvent(event, listener));
    return () => off.forEach(unsubscribe => unsubscribe());
  }, [tools]);
  const instruction = useSyncExternalStore(subscribe, () => tools.getActiveTool()?.getState().instruction, () => '');
  const active = tools.getActiveTool();
  const drawing = tools.isDrawing();
  const polygon = active instanceof PolygonTool && drawing ? active : null;
  const message = simulating ? 'Reset the simulation to edit.' :
    tools.getCurrentMode() === 'edit' ? hasShape ? 'Select a screw to remove it or an open spot to add one.' : 'Choose a drawing tool or open a shape file.' :
    polygon ? 'Set the radius.' : instruction?.replace(/^Click to (\w)/, (_, letter: string) => letter.toUpperCase()).replace(/ \(Use mouse wheel.*\)/, '');

  return (
    <div className="drawing-status">
      <span id="drawing-instruction" role="status">{message}</span>
      {polygon && !simulating && <div className="polygon-controls">
        <button className="ui-button" aria-label="Fewer sides" disabled={polygon.getSides() <= 3} onClick={() => tools.handleWheel(1)}><Icon name="minus" size={16} /></button>
        <span>{polygon.getSides()} sides</span>
        <button className="ui-button" aria-label="More sides" disabled={polygon.getSides() >= 12} onClick={() => tools.handleWheel(-1)}><Icon name="new" size={16} /></button>
      </div>}
      {drawing && !simulating && <button className="ui-button cancel-drawing" title="Cancel drawing (Esc)"
        onClick={() => tools.cancelDrawing()}><Icon name="close" size={16} /> Cancel</button>}
    </div>
  );
}
