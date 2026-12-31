'use client';

import { useState, useEffect } from 'react';
import { GridManager, type GridSettings } from '../systems/GridManager';

interface GridControlsProps {
  gridManager: GridManager;
  className?: string;
}

const GRID_SIZE_OPTIONS = [
  { value: 5, label: '5px' },
  { value: 10, label: '10px' },
  { value: 20, label: '20px' },
  { value: 50, label: '50px' }
];

export function GridControls({ gridManager, className = '' }: GridControlsProps) {
  const [settings, setSettings] = useState<GridSettings>(gridManager.getSettings());

  useEffect(() => {
    const updateSettings = () => {
      setSettings(gridManager.getSettings());
    };

    // Subscribe to grid events to update UI
    const unsubscribeToggled = gridManager.subscribeToEvent('editor:grid:toggled', updateSettings);
    const unsubscribeSizeChanged = gridManager.subscribeToEvent('editor:grid:size:changed', updateSettings);
    const unsubscribeSnapToggled = gridManager.subscribeToEvent('editor:grid:snap:toggled', updateSettings);

    return () => {
      unsubscribeToggled();
      unsubscribeSizeChanged();
      unsubscribeSnapToggled();
    };
  }, [gridManager]);

  const handleGridToggle = (enabled: boolean) => {
    gridManager.updateSettings({ enabled });
  };

  const handleGridSizeChange = (size: number) => {
    gridManager.updateSettings({ size });
  };

  const handleSnapToggle = (snapEnabled: boolean) => {
    gridManager.updateSettings({ snapEnabled });
  };

  return (
    <section className={`grid-controls ${className}`} aria-labelledby="grid-controls-title">
      <h3 id="grid-controls-title" className="grid-controls__title">
        Grid Settings
      </h3>
      
      <div className="grid-controls__body">
        {/* Grid Enabled Toggle */}
        <div className="grid-controls__row">
          <label 
            htmlFor="grid-enabled" 
            className="text-sm text-gray-600 dark:text-gray-400"
          >
            Show Grid
          </label>
          <input
            id="grid-enabled"
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => handleGridToggle(e.target.checked)}
            className="grid-controls__checkbox"
          />
        </div>

        {/* Grid Size Selector */}
        <div className="grid-controls__row">
          <label 
            htmlFor="grid-size" 
            className="text-sm text-gray-600 dark:text-gray-400"
          >
            Grid Size
          </label>
          <select
            id="grid-size"
            value={settings.size}
            onChange={(e) => handleGridSizeChange(Number(e.target.value))}
            disabled={!settings.enabled}
            className="grid-controls__select"
          >
            {GRID_SIZE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Snap to Grid Toggle */}
        <div className="grid-controls__row">
          <label 
            htmlFor="grid-snap" 
            className="text-sm text-gray-600 dark:text-gray-400"
          >
            Snap to Grid
          </label>
          <input
            id="grid-snap"
            type="checkbox"
            checked={settings.snapEnabled}
            onChange={(e) => handleSnapToggle(e.target.checked)}
            disabled={!settings.enabled}
            className="grid-controls__checkbox"
          />
        </div>

        {/* Grid Info */}
        {settings.enabled && (
          <div className="grid-controls__summary" aria-live="polite">
            <div>Grid: {settings.size}px spacing</div>
            <div>Snap: {settings.snapEnabled ? 'Enabled' : 'Disabled'}</div>
          </div>
        )}
      </div>
    </section>
  );
}
