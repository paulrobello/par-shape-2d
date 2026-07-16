'use client';

import React, { useState, useSyncExternalStore, useCallback } from 'react';
import { EditorManager } from '@/editor/core/EditorManager';
import { EditorTheme } from '@/editor/utils/theme';
import { GridControls } from '@/editor/components/GridControls';
import { planPropertyChange } from '@/app/editor/utils/propertyChangePlanner';
import {
  describeBasicFields,
  describeDimensionFields,
  describePhysicsFields,
  describeRenderingFields,
  describeScrewPlacementFields,
  describeVisualFields,
  describeBehaviorFields,
  type PropertyFieldDescriptor,
} from '@/app/editor/utils/propertyFieldDescriptors';
import { FormField } from './FormField';

interface PropertyPanelProps {
  editorManager: EditorManager | null;
  theme: EditorTheme;
}

export const PropertyPanel: React.FC<PropertyPanelProps> = ({ editorManager, theme }) => {
  const [collapsed, setCollapsed] = useState<{ [section: string]: boolean }>({});

  // ARC-009: currentShape derives from the editor-state store via
  // useSyncExternalStore. getCurrentShape() returns a stable reference that
  // only changes when a property edit deep-clones the shape, so non-shape state
  // changes (e.g. toggling simulation) don't re-render this panel. Replaces the
  // subscribe-in-effect + setState initial-sync QA-004 deliberately left.
  const subscribeCurrentShape = useCallback(
    (listener: () => void) => {
      if (!editorManager) return () => {};
      return editorManager.getEditorState().onStateChange(listener);
    },
    [editorManager],
  );
  const readCurrentShape = useCallback(
    () => (editorManager ? editorManager.getEditorState().getCurrentShape() : null),
    [editorManager],
  );
  const currentShape = useSyncExternalStore(subscribeCurrentShape, readCurrentShape, () => null);

  const handlePropertyChange = useCallback(async (path: string, value: unknown) => {
    if (!editorManager) return;

    const propertyManager = editorManager.getPropertyManager();
    const eventBus = propertyManager['eventBus']; // Access protected eventBus
    const dimensions = editorManager.getEditorState().getState().currentShape?.dimensions;

    // Dimension-type transitions, fixed-mode .min/.max rewrites, and the plain
    // fall-through are all decided by the pure planner; emit each in order.
    for (const emit of planPropertyChange(path, value, dimensions)) {
      await eventBus.emit({ type: 'editor:property:changed', payload: emit });
    }
  }, [editorManager]);

  const handleRandomizeAll = useCallback(async () => {
    if (!editorManager) return;

    const propertyManager = editorManager.getPropertyManager();
    const eventBus = propertyManager['eventBus']; // Access protected eventBus
    await eventBus.emit({
      type: 'editor:property:random:requested',
      payload: {},
    });
  }, [editorManager]);

  const handleResetAll = useCallback(async () => {
    if (!editorManager) return;

    const propertyManager = editorManager.getPropertyManager();
    const eventBus = propertyManager['eventBus']; // Access protected eventBus
    await eventBus.emit({
      type: 'editor:property:reset:requested',
      payload: {},
    });
  }, [editorManager]);

  const toggleSection = useCallback((section: string) => {
    setCollapsed(prev => ({ ...prev, [section]: !prev[section] }));
  }, []);

  const renderFields = (descriptors: PropertyFieldDescriptor[]) =>
    descriptors.map((field) => (
      <FormField
        key={field.path}
        label={field.label}
        path={field.path}
        value={field.value}
        type={field.type}
        options={field.options}
        min={field.min}
        max={field.max}
        step={field.step}
        disabled={field.disabled}
        onChange={handlePropertyChange}
        error={undefined}
        theme={theme}
      />
    ));

  const renderSection = (title: string, sectionKey: string, children: React.ReactNode) => (
    <div style={{ marginBottom: '16px' }}>
      <div
        onClick={() => toggleSection(sectionKey)}
        style={{
          padding: '8px',
          backgroundColor: theme.background.tertiary,
          border: `1px solid ${theme.border.primary}`,
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 'bold',
          color: theme.text.primary,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {title}
        <span style={{ color: theme.text.secondary }}>{collapsed[sectionKey] ? '▼' : '▲'}</span>
      </div>
      {!collapsed[sectionKey] && (
        <div style={{ padding: '12px', border: `1px solid ${theme.border.primary}`, borderTop: 'none' }}>
          {children}
        </div>
      )}
    </div>
  );

  if (!currentShape) {
    return (
      <div style={{ padding: '16px' }}>
        <h3 style={{ margin: '0 0 16px 0', color: theme.text.primary }}>Properties</h3>
        <p style={{ color: theme.text.secondary, fontSize: '14px' }}>
          No shape selected. Load a shape file to begin editing.
        </p>
      </div>
    );
  }

  return (
    <div style={{
      padding: '16px',
      height: '100%',
      overflowY: 'auto',
      fontSize: '12px'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '16px'
      }}>
        <h3 style={{ margin: 0, color: theme.text.primary }}>Properties</h3>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={handleRandomizeAll}
            style={{
              padding: '4px 8px',
              border: `1px solid ${theme.button.backgroundActive}`,
              borderRadius: '4px',
              backgroundColor: theme.button.backgroundActive,
              color: 'white',
              cursor: 'pointer',
              fontSize: '10px',
            }}
          >
            Random
          </button>
          <button
            onClick={handleResetAll}
            style={{
              padding: '4px 8px',
              border: '1px solid #6c757d',
              borderRadius: '4px',
              backgroundColor: '#6c757d',
              color: 'white',
              cursor: 'pointer',
              fontSize: '10px',
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {renderSection('Basic', 'basic', renderFields(describeBasicFields(currentShape)))}
      {renderSection('Dimensions', 'dimensions', renderFields(describeDimensionFields(currentShape.dimensions)))}
      {renderSection('Physics', 'physics', renderFields(describePhysicsFields(currentShape.physics)))}
      {renderSection('Rendering', 'rendering', renderFields(describeRenderingFields(currentShape.rendering)))}
      {renderSection('Screw Placement', 'screwPlacement', (
        <>
          {renderFields(describeScrewPlacementFields(currentShape.screwPlacement))}

          {/* Custom Strategy Note */}
          {currentShape.screwPlacement?.strategy === 'custom' && (
            <div style={{
              padding: '8px',
              backgroundColor: theme.background.tertiary,
              borderRadius: '4px',
              fontSize: '12px',
              color: theme.text.secondary,
              marginBottom: '12px'
            }}>
              Custom positions are set by clicking on the canvas
            </div>
          )}
        </>
      ))}
      {renderSection('Visual', 'visual', renderFields(describeVisualFields(currentShape.visual)))}
      {renderSection('Behavior', 'behavior', renderFields(describeBehaviorFields(currentShape.behavior)))}

      {/* Grid Settings */}
      {editorManager && (
        <div className="border-t pt-4">
          <GridControls
            gridManager={editorManager.getGridManager()}
            className="mt-2"
          />
        </div>
      )}
    </div>
  );
};
