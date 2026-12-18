import { listen } from '@/shared/dom';
import type { Vec2 } from '@/shared/math';

/** What the pointer controller asks of the game. Screen coordinates are CSS pixels. */
export interface PointerHost {
  /** Grabs the crate under the point. @returns false when there is none. */
  readonly grabAt: (screen: Vec2) => boolean;
  readonly moveHeld: (screen: Vec2) => void;
  readonly releaseHeld: () => void;
  readonly removeAt: (screen: Vec2) => void;
  readonly isCrateAt: (screen: Vec2) => boolean;
}

/** Event position in canvas CSS pixels. */
export const screenPointOf = (event: MouseEvent, canvas: HTMLCanvasElement): Vec2 => {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
};

/**
 * Press on a crate to pick it up, move to carry it, release to let go (a quick flick throws it),
 * double-click to remove it. While a crate is held, moves are tracked on the whole window, so a
 * crate dragged out of the dock or over the HUD keeps following the pointer.
 */
export class PointerController {
  readonly #canvas: HTMLCanvasElement;
  readonly #host: PointerHost;
  readonly #disposers: (() => void)[] = [];
  #activePointer: number | null = null;

  constructor(canvas: HTMLCanvasElement, host: PointerHost) {
    this.#canvas = canvas;
    this.#host = host;
    this.#disposers.push(
      listen(canvas, 'pointerdown', (event: PointerEvent) => {
        this.#onCanvasDown(event);
      }),
      listen(canvas, 'pointermove', (event: PointerEvent) => {
        this.#updateCursor(event);
      }),
      listen(canvas, 'dblclick', (event: MouseEvent) => {
        this.#host.removeAt(screenPointOf(event, this.#canvas));
      }),
      listen(window, 'pointermove', (event: PointerEvent) => {
        this.#onWindowMove(event);
      }),
      listen(window, 'pointerup', (event: PointerEvent) => {
        this.#onWindowUp(event);
      }),
      listen(window, 'pointercancel', (event: PointerEvent) => {
        this.#onWindowUp(event);
      }),
    );
  }

  /** Continues a hold that started elsewhere (a crate dragged out of the dock). */
  follow(event: PointerEvent): void {
    this.#activePointer = event.pointerId;
    this.#canvas.style.cursor = 'grabbing';
  }

  dispose(): void {
    for (const dispose of this.#disposers) {
      dispose();
    }
  }

  #onCanvasDown(event: PointerEvent): void {
    if (this.#activePointer !== null) {
      return;
    }
    const grabbed = this.#host.grabAt(screenPointOf(event, this.#canvas));
    if (grabbed) {
      event.preventDefault();
      this.follow(event);
    }
  }

  #onWindowMove(event: PointerEvent): void {
    if (event.pointerId !== this.#activePointer) {
      return;
    }
    this.#host.moveHeld(screenPointOf(event, this.#canvas));
  }

  #onWindowUp(event: PointerEvent): void {
    if (event.pointerId !== this.#activePointer) {
      return;
    }
    this.#activePointer = null;
    this.#host.releaseHeld();
    this.#updateCursor(event);
  }

  #updateCursor(event: PointerEvent): void {
    if (this.#activePointer !== null) {
      return;
    }
    const overCrate = this.#host.isCrateAt(screenPointOf(event, this.#canvas));
    this.#canvas.style.cursor = overCrate ? 'grab' : 'default';
  }
}
