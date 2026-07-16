'use client';

import { useState, useSyncExternalStore, useCallback } from 'react';
import { DrawingToolManager } from '../systems/DrawingToolManager';
import { getButtonClasses } from '@/shared/styles/ButtonStyles';

interface ToolPaletteProps {
  drawingToolManager: DrawingToolManager;
  className?: string;
}

interface ToolConfig {
  name: string;
  displayName: string;
  cursor: string;
  icon?: string;
  description?: string;
}

// Tool icons using simple Unicode symbols for now
const TOOL_ICONS: Record<string, string> = {
  circle: '⭕',
  polygon: '⬢',
  rectangle: '▭',
  square: '⬜',
  capsule: '💊',
  path: '✏️'
};

export function ToolPalette({ drawingToolManager, className = '' }: ToolPaletteProps) {
  // Tools are registered once during editor setup and never change at runtime,
  // so read the list once (lazy initializer) — matches the prior effect, which
  // only read tools on mount. (getToolConfigs() returns a fresh array each call,
  // so it cannot be a useSyncExternalStore snapshot.)
  const [tools] = useState<ToolConfig[]>(() => drawingToolManager.getToolConfigs());

  // ARC-009: active tool derives from the drawing-tool store via
  // useSyncExternalStore (string primitive — referentially stable). Replaces
  // the mount-time setActiveTool + setState-in-effect subscription.
  const subscribeActiveTool = useCallback(
    (listener: () => void) =>
      drawingToolManager.subscribeToEvent('editor:tool:selected', listener),
    [drawingToolManager],
  );
  const getActiveTool = useCallback(
    () => drawingToolManager.getActiveToolName(),
    [drawingToolManager],
  );
  const activeTool = useSyncExternalStore(subscribeActiveTool, getActiveTool, () => null);

  const handleToolSelect = (toolName: string) => {
    drawingToolManager.selectTool(toolName);
  };

  const getToolIcon = (toolName: string): string => {
    return TOOL_ICONS[toolName] || '🔧';
  };

  return (
    <div className={`tool-palette flex flex-col items-center ${className}`}>
      <div className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
        Tools
      </div>
      
      <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded bg-gray-50 dark:bg-gray-800 p-1.5">
        <div className="flex items-center space-x-1">
          {tools.map((tool) => (
            <button
              key={tool.name}
              onClick={() => handleToolSelect(tool.name)}
              title={tool.description || tool.displayName}
              className={getButtonClasses({
                variant: activeTool === tool.name ? 'primary' : 'secondary',
                size: 'small',
                active: activeTool === tool.name
              })}
              style={{
                minWidth: '80px',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '16px' }}>{getToolIcon(tool.name)}</span>
              <span>{tool.displayName}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}