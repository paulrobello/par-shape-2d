'use client';

import { useRef } from 'react';
import { toast } from 'react-toastify';
import { EditorManager } from '@/editor/core/EditorManager';
import { Icon } from '@/components/Icon';

export function confirmReplace(editor: EditorManager): boolean {
  return (!editor.getEditorState().isDirty() && !editor.getDrawingToolManager().isDrawing()) ||
    window.confirm('Discard your unsaved shape changes?');
}

export function loadShape(editor: EditorManager, file?: File): void {
  if (!file) return;
  const files = editor.getFileManager();
  if (!files.isValidFileType(file)) {
    toast.error('Open a shape saved as a JSON file.');
    return;
  }
  if (confirmReplace(editor)) void files.loadFromFile(file);
}

export function FileControls({ editor, hasShape }: { editor: EditorManager; hasShape: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const state = editor.getEditorState();

  const startNew = async () => {
    if (!confirmReplace(editor)) return;
    editor.getDrawingToolManager().cancelDrawing();
    await state.clearCurrentShape();
    editor.getDrawingToolManager().selectTool('circle');
  };

  const save = () => {
    const shape = state.getCurrentShape();
    if (shape) void editor.getFileManager().saveShapeDefinition(shape);
  };

  const copy = async () => {
    const shape = state.getCurrentShape();
    if (!shape) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(shape, null, 2));
      toast.success('Shape JSON copied.');
    } catch {
      toast.error('Clipboard unavailable. Use Save to download the JSON file.');
    }
  };

  return (
    <div className="file-controls" role="group" aria-label="Shape files">
      <input ref={input} type="file" hidden accept=".json,application/json"
        onChange={event => {
          loadShape(editor, event.target.files?.[0]);
          event.target.value = '';
        }} />
      <button className="ui-button" onClick={startNew} title="New shape"><Icon name="new" size={18} /> New</button>
      <button className="ui-button" onClick={() => input.current?.click()} title="Open a shape JSON file"><Icon name="open" size={18} /> Open</button>
      <button className="ui-button" disabled={!hasShape} onClick={copy} title="Copy JSON to clipboard"><Icon name="copy" size={18} /> Copy</button>
      <button className="ui-button" disabled={!hasShape} onClick={save} title="Download shape JSON"><Icon name="save" size={18} /> Save</button>
    </div>
  );
}
