/**
 * InputManager - DOM input plumbing collaborator extracted from GameManager (ARC-017).
 *
 * Owns two self-contained responsibilities that previously lived in GameManager:
 *   1. Canvas/window DOM listener lifecycle (`attach` / `detach`).
 *   2. Screen -> world coordinate transformation for mouse and touch events.
 *
 * The actual input *dispatch* (what each key/click does) stays in GameManager,
 * because it is tightly coupled to game state and the manager sub-systems.
 * GameManager binds its handler methods and passes them into `attach`; this
 * class is responsible only for registering and removing them on the correct DOM
 * targets, and for converting raw event coordinates into game-world coordinates.
 *
 * Render state is injected as a provider callback so this class holds no parent
 * reference and needs no lifecycle of its own beyond `attach`/`detach`.
 */

import type { Vector2 } from '@/types/game';
import type { RenderState } from './managers/GameManagerTypes';

/**
 * Bound DOM handler set. GameManager constructs these once (via `.bind`) so the
 * same function reference is used for both `addEventListener` and
 * `removeEventListener`, which is required for listener identity matching.
 */
export interface InputManagerHandlers {
  readonly handleClick: (event: MouseEvent) => void;
  readonly handleTouchStart: (event: TouchEvent) => void;
  readonly handleTouchEnd: (event: TouchEvent) => void;
  readonly handleKeyDown: (event: KeyboardEvent) => void;
  readonly handleKeyUp: (event: KeyboardEvent) => void;
}

/** Dependencies injected by GameManager. */
export interface InputManagerDeps {
  /** Current render state (source of canvas + scale/offset for coord transform). */
  readonly getRenderState: () => RenderState;
}

export class InputManager {
  private readonly deps: InputManagerDeps;
  private canvas: HTMLCanvasElement | null = null;
  private handlers: InputManagerHandlers | null = null;

  constructor(deps: InputManagerDeps) {
    this.deps = deps;
  }

  /**
   * Registers canvas (mouse/touch) and window (keyboard) event listeners using
   * the supplied bound handlers. The same handler references must later be
   * passed to {@link detach} (implicitly — this class retains them) so the
   * listeners can be removed.
   *
   * @param canvas - Canvas target for mouse/touch events
   * @param handlers - Bound handler functions (stable references)
   */
  public attach(canvas: HTMLCanvasElement, handlers: InputManagerHandlers): void {
    this.canvas = canvas;
    this.handlers = handlers;

    // Mouse events (desktop)
    canvas.addEventListener('click', handlers.handleClick);

    // Touch events (mobile)
    canvas.addEventListener('touchstart', handlers.handleTouchStart, { passive: false });
    canvas.addEventListener('touchend', handlers.handleTouchEnd, { passive: false });

    // Keyboard events for debug
    window.addEventListener('keydown', handlers.handleKeyDown);
    window.addEventListener('keyup', handlers.handleKeyUp);
  }

  /**
   * Removes all listeners registered by {@link attach}. Safe to call when not
   * attached (no-op).
   *
   * Note: this removes canvas listeners from the canvas captured at `attach`
   * time. (Previously GameManager read the canvas from render state at destroy
   * time, but render cleanup nulls that reference first, so canvas removal was
   * effectively dead code — a silent leak. This class retains its own canvas
   * reference and performs the removal as intended.)
   */
  public detach(): void {
    if (this.canvas && this.handlers) {
      this.canvas.removeEventListener('click', this.handlers.handleClick);
      this.canvas.removeEventListener('touchstart', this.handlers.handleTouchStart);
      this.canvas.removeEventListener('touchend', this.handlers.handleTouchEnd);
    }

    if (this.handlers) {
      window.removeEventListener('keydown', this.handlers.handleKeyDown);
      window.removeEventListener('keyup', this.handlers.handleKeyUp);
    }

    this.canvas = null;
    this.handlers = null;
  }

  // The backing store can be denser than the CSS box on high-DPI displays.
  private toWorld(clientX: number, clientY: number): Vector2 {
    const { canvas, canvasScale, canvasOffset } = this.deps.getRenderState();
    const rect = canvas?.getBoundingClientRect();
    if (!canvas || !rect?.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) * canvas.width / rect.width - canvasOffset.x) / canvasScale,
      y: ((clientY - rect.top) * canvas.height / rect.height - canvasOffset.y) / canvasScale,
    };
  }

  public mouseEventToPoint(event: Pick<MouseEvent, 'clientX' | 'clientY'>): Vector2 {
    return this.toWorld(event.clientX, event.clientY);
  }

  public touchEventToPoint(event: { changedTouches: ArrayLike<Pick<Touch, 'clientX' | 'clientY'>> }): Vector2 {
    const touch = event.changedTouches[0];
    return touch ? this.toWorld(touch.clientX, touch.clientY) : { x: 0, y: 0 };
  }
}
