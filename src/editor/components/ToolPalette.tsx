'use client';

import { useState, useSyncExternalStore, useCallback } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { DrawingToolManager } from '../systems/DrawingToolManager';

const icons: Record<string, IconName> = {
  select: 'select', circle: 'circle', polygon: 'polygon', rectangle: 'rectangle', capsule: 'capsule', path: 'path',
};

interface ToolPaletteProps {
  drawingToolManager: DrawingToolManager;
  disabled: boolean;
}

export function ToolPalette({ drawingToolManager: tools, disabled }: ToolPaletteProps) {
  const [configs] = useState(() => tools.getToolConfigs());
  const subscribe = useCallback((listener: () => void) =>
    tools.subscribeToEvent('editor:tool:selected', listener), [tools]);
  const active = useSyncExternalStore(subscribe, () => tools.getActiveToolName(), () => null);

  return (
    <div className="tool-palette" role="group" aria-label="Drawing tools">
      {configs.map(tool => (
        <button key={tool.name} type="button" className="tool-button"
          onClick={() => { if (tool.name !== active) tools.selectTool(tool.name); }}
          aria-pressed={active === tool.name} disabled={disabled}
          title={disabled ? 'Reset simulation to edit' : tool.description || tool.displayName}>
          <Icon name={icons[tool.name]} size={22} />
          <span>{tool.displayName}</span>
        </button>
      ))}
    </div>
  );
}
