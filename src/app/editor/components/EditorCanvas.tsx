'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, useCallback } from 'react';
import { Icon } from '@/components/Icon';
import { EditorManager } from '@/editor/core/EditorManager';
import { PropertyPanel } from './PropertyPanel';
import { PlaygroundArea } from './PlaygroundArea';
import { FileControls, loadShape, confirmReplace } from './FileControls';
import { SimulationControls } from './SimulationControls';
import { useDarkMode } from '@/editor/utils/useDarkMode';
import { getTheme } from '@/editor/utils/theme';
import { ToolPalette } from '@/editor/components/ToolPalette';
import { DrawingOverlay } from '@/editor/components/DrawingOverlay';
import { initializePolyDecomp } from '@/game/utils/PhysicsInit';
import { UpdateNotice } from '@/components/launch/UpdateNotice';
import './editor.css';

const wideScreen = '(min-width: 900px)';

function subscribeWidth(listener: () => void) {
  const query = window.matchMedia(wideScreen);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function EditorCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const [editor, setEditor] = useState<EditorManager | null>(null);
  const [failed, setFailed] = useState(false);
  const [dropping, setDropping] = useState(false);
  const theme = getTheme(useDarkMode());
  const state = editor?.getEditorState();
  const subscribe = useCallback((listener: () => void) => state?.onStateChange(listener) ?? (() => {}), [state]);
  const dirty = useSyncExternalStore(subscribe, () => state?.isDirty() ?? false, () => false);
  const simulating = useSyncExternalStore(subscribe, () => state?.isSimulating() ?? false, () => false);
  const shape = useSyncExternalStore(subscribe, () => state?.getCurrentShape() ?? null, () => null);
  const tools = editor?.getDrawingToolManager();
  const wide = useSyncExternalStore(subscribeWidth, () => window.matchMedia(wideScreen).matches, () => false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    initializePolyDecomp();
    let manager: EditorManager | undefined;
    let disposed = false;
    queueMicrotask(async () => {
      if (disposed) return;
      try {
        const candidate = new EditorManager();
        await candidate.initializeEditor(canvas, container);
        if (disposed) candidate.destroy();
        else {
          manager = candidate;
          setEditor(candidate);
        }
      } catch (error) {
        console.error('Failed to initialize editor', error);
        if (!disposed) setFailed(true);
      }
    });
    return () => {
      disposed = true;
      manager?.destroy();
    };
  }, []);

  useEffect(() => { editor?.setTheme(theme); }, [editor, theme]);

  useEffect(() => {
    if (!editor) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (editor.getEditorState().isDirty() || editor.getDrawingToolManager().isDrawing()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [editor]);

  return (
    <main className="editor-container" data-dirty={dirty}
      onDragOver={event => {
        event.preventDefault();
        if (event.dataTransfer.types.includes('Files')) setDropping(true);
      }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDropping(false); }}
      onDrop={event => {
        event.preventDefault();
        setDropping(false);
        if (editor) loadShape(editor, event.dataTransfer.files[0]);
      }}>
      <UpdateNotice hasUnsavedChanges={dirty} />
      <header className="editor-toolbar">
        <div className="editor-heading">
          <Link className="ui-button" title="Back to game" aria-label="Back to game" href="/"
            onNavigate={event => { if (editor && !confirmReplace(editor)) event.preventDefault(); }}>
            <Icon name="back" />
          </Link>
          <h1><span>Shape </span>editor</h1>
        </div>
        {editor && <FileControls editor={editor} hasShape={!!shape} />}
        <div className="document-name">
          <span>{shape?.name || 'Untitled shape'}</span>
          {dirty && <strong>Unsaved</strong>}
        </div>
        {editor && <SimulationControls editorManager={editor} theme={theme} />}
        <button className="ui-button inspector-toggle" disabled={!editor}
          aria-label="Open properties" title="Properties and grid" aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}>
          <Icon name="settings" />
        </button>
      </header>
      <div className="editor-workspace">
        {tools && <ToolPalette drawingToolManager={tools} disabled={simulating} />}
        <div className="work-area">
          <div ref={containerRef} className="drawing-surface">
            <canvas ref={canvasRef} aria-label="Draw shapes and place screws" aria-describedby="drawing-instruction" />
            {editor && <PlaygroundArea editorManager={editor} canvasRef={canvasRef} />}
            {!editor && <div className="editor-status" role="status">{failed ?
              <button className="ui-button" onClick={() => location.reload()}>Editor failed to start. Reload</button> :
              'Preparing editor…'}</div>}
          </div>
          {tools && <DrawingOverlay drawingToolManager={tools} hasShape={!!shape} simulating={simulating} />}
        </div>
        {wide && <aside className="inspector-sidebar" aria-label="Shape settings">
          {editor && <PropertyPanel editorManager={editor} theme={theme} />}
        </aside>}
      </div>
      {!wide && <dialog className="inspector-drawer" ref={drawer} aria-label="Properties and grid"
        onClick={event => { if (event.target === drawer.current) drawer.current?.close(); }}>
        <div className="drawer-body">
          <button className="ui-button drawer-close" onClick={() => drawer.current?.close()}>
            <Icon name="check" size={17} /> Done
          </button>
          {editor && <PropertyPanel editorManager={editor} theme={theme} />}
        </div>
      </dialog>}
      {dropping && <div className="drop-zone">Drop a shape JSON file to open it</div>}
    </main>
  );
}
