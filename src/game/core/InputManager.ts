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

  /**
   * Converts mouse event screen coordinates to normalized game world coordinates.
   *
   * Coordinate Transformation Pipeline:
   * 1. Extract screen coordinates from mouse event (clientX, clientY)
   * 2. Subtract canvas bounding rect offset (handles viewport positioning)
   * 3. Subtract canvas rendering offset (handles canvas centering)
   * 4. Divide by canvas scale factor (handles responsive scaling/zoom)
   *
   * Result: Normalized game coordinates independent of screen size and canvas scaling
   *
   * @param event - Mouse event containing screen coordinates
   * @returns Normalized game coordinates for collision detection and interaction
   */
  public mouseEventToPoint(event: MouseEvent): Vector2 {
    const renderState = this.deps.getRenderState();
    const rect = renderState.canvas?.getBoundingClientRect();

    if (!rect) return { x: 0, y: 0 };

    // Convert from screen coordinates to game coordinates
    const x = (event.clientX - rect.left - renderState.canvasOffset.x) / renderState.canvasScale;
    const y = (event.clientY - rect.top - renderState.canvasOffset.y) / renderState.canvasScale;

    return { x, y };
  }

  /**
   * Converts touch event screen coordinates to normalized game world coordinates.
   *
   * Touch-Specific Handling:
   * 1. Uses changedTouches[0] to get primary touch point
   * 2. Applies same coordinate transformation as mouse events
   * 3. Handles multi-touch by using first touch point only
   * 4. Guards against touch events with no touch data
   *
   * Mobile Considerations:
   * - Touch coordinates include viewport scaling effects
   * - Handles device pixel ratio and zoom levels automatically
   * - Compatible with preventDefault() touch behavior prevention
   *
   * @param event - Touch event containing screen coordinates
   * @returns Normalized game coordinates for mobile interaction
   */
  public touchEventToPoint(event: TouchEvent): Vector2 {
    const renderState = this.deps.getRenderState();
    const rect = renderState.canvas?.getBoundingClientRect();

    if (!rect || event.changedTouches.length === 0) return { x: 0, y: 0 };

    const touch = event.changedTouches[0];

    // Convert from screen coordinates to game coordinates
    const x = (touch.clientX - rect.left - renderState.canvasOffset.x) / renderState.canvasScale;
    const y = (touch.clientY - rect.top - renderState.canvasOffset.y) / renderState.canvasScale;

    return { x, y };
  }
}
