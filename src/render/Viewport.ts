import { VIEW } from '@/config';
import type { Vec2 } from '@/shared/math';

/**
 * Maps world metres (y up) to CSS pixels (y down), fitting the VIEW region into the canvas
 * while keeping the aspect ratio. Extra space on wide or tall screens shows more sky.
 */
export class Viewport {
  #scale = 1;
  #originX = 0;
  #originY = 0;
  #width = 1;
  #height = 1;

  /** CSS pixels per metre. */
  get scale(): number {
    return this.#scale;
  }

  get width(): number {
    return this.#width;
  }

  get height(): number {
    return this.#height;
  }

  resize(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    const viewHeight = VIEW.top - VIEW.bottom;
    this.#scale = Math.min(width / (VIEW.halfWidth * 2), height / viewHeight);
    this.#originX = width / 2;
    // Centre the view region; spare height on tall screens becomes sky above and void below.
    const viewCentreY = (VIEW.top + VIEW.bottom) / 2;
    this.#originY = height / 2 + viewCentreY * this.#scale;
  }

  toScreen(point: Readonly<Vec2>, out: Vec2 = { x: 0, y: 0 }): Vec2 {
    out.x = this.#originX + point.x * this.#scale;
    out.y = this.#originY - point.y * this.#scale;
    return out;
  }

  toWorld(point: Readonly<Vec2>): Vec2 {
    return {
      x: (point.x - this.#originX) / this.#scale,
      y: (this.#originY - point.y) / this.#scale,
    };
  }
}
