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
import './inspector.css';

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
  const simulating = useSyncExternalStore(subscribeCurrentShape,
    () => editorManager?.getEditorState().isSimulating() ?? false, () => false);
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
    if (!editorManager || !window.confirm('Reset the properties to their original values?')) return;

    const propertyManager = editorManager.getPropertyManager();
    const eventBus = propertyManager['eventBus'];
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
        disabled={field.disabled || simulating}
        onChange={handlePropertyChange}
        error={undefined}
        theme={theme}
      />
    ));

  const renderSection = (title: string, sectionKey: string, children: React.ReactNode) => (
    <section className="inspector-section" aria-labelledby={`inspector-section-${sectionKey}`}>
      <button id={`inspector-section-${sectionKey}`} type="button" className="inspector-section__toggle" onClick={() => toggleSection(sectionKey)} aria-expanded={!collapsed[sectionKey]}>
        <span>{title}</span><span className="inspector-section__chevron" aria-hidden="true">{collapsed[sectionKey] ? '+' : '−'}</span>
      </button>
      {!collapsed[sectionKey] && (
        <div className="inspector-section__body">
          {children}
        </div>
      )}
    </section>
  );

  if (!currentShape) {
    return (
      <div className="inspector" style={{ color: theme.text.primary }}>
        <div className="inspector__header"><h2>Properties</h2></div>
        <div className="inspector-empty"><h3>No shape selected</h3><p>Draw on the grid or open a shape JSON file to edit its properties.</p></div>
        {editorManager && <GridControls gridManager={editorManager.getGridManager()} />}
      </div>
    );
  }

  return (
    <div className="inspector" style={{ color: theme.text.primary }}>
      <div className="inspector__header">
        <h2>Properties</h2>
        <div className="inspector__actions">
          <button
            disabled={simulating}
            onClick={handleRandomizeAll}
            className="inspector-button inspector-button--secondary"
          >
            Randomize
          </button>
          <button
            disabled={simulating}
            onClick={handleResetAll}
            className="inspector-button inspector-button--reset"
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
            <div className="inspector-note" style={{ color: theme.text.secondary }}>
              Custom positions are set by clicking on the canvas
            </div>
          )}
        </>
      ))}
      {renderSection('Visual', 'visual', renderFields(describeVisualFields(currentShape.visual)))}
      {renderSection('Behavior', 'behavior', renderFields(describeBehaviorFields(currentShape.behavior)))}

      {/* Grid Settings */}
      {editorManager && (
        <div className="inspector-grid">
          <GridControls
            gridManager={editorManager.getGridManager()}
            className="mt-2"
          />
        </div>
      )}
    </div>
  );
};
