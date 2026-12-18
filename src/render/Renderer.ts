import type { Pose, Vec2 } from '@/shared/math';
import {
  paintCrate,
  paintCrateShadow,
  paintFulcrum,
  paintHeldOutline,
  paintIsland,
  paintPlank,
  paintSky,
} from './painters';
import type { CrateFrame, Frame } from './types';
import { Viewport } from './Viewport';

/** Device-pixel-ratio cap: sharper than this only costs fill rate. */
const MAX_PIXEL_RATIO = 2;

/**
 * Canvas 2D renderer. The static backdrop (sky, island, fulcrum) is painted once per resize
 * into an offscreen canvas; each frame only blits it and draws the plank and the crates.
 */
export class Renderer {
  readonly viewport = new Viewport();
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #backdrop = document.createElement('canvas');
  readonly #screenPoint: Vec2 = { x: 0, y: 0 };
  #pixelRatio = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#ctx = requireContext(canvas);
  }

  /** Matches the canvas to its CSS size and repaints the backdrop. */
  resize(): void {
    const width = Math.max(1, this.#canvas.clientWidth);
    const height = Math.max(1, this.#canvas.clientHeight);
    this.#pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.viewport.resize(width, height);

    for (const canvas of [this.#canvas, this.#backdrop]) {
      canvas.width = Math.round(width * this.#pixelRatio);
      canvas.height = Math.round(height * this.#pixelRatio);
    }
    this.#paintBackdrop();
  }

  draw(frame: Frame): void {
    const ctx = this.#ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.#backdrop, 0, 0);
    ctx.setTransform(this.#pixelRatio, 0, 0, this.#pixelRatio, 0, 0);

    for (const crate of frame.crates) {
      this.#withBodyTransform(crate.pose, () => {
        paintCrateShadow(ctx, crate.kind, this.viewport.scale);
      });
    }
    this.#withBodyTransform(frame.plank, () => {
      paintPlank(ctx, this.viewport.scale);
    });
    for (const crate of frame.crates) {
      this.#drawCrate(crate, crate.id === frame.heldId);
    }
  }

  #drawCrate(crate: CrateFrame, isHeld: boolean): void {
    this.#withBodyTransform(crate.pose, () => {
      if (isHeld) {
        paintHeldOutline(this.#ctx, crate.kind, this.viewport.scale);
      }
      paintCrate(this.#ctx, crate.kind, this.viewport.scale, crate.pose.angle);
    });
  }

  /** Runs `paint` with the origin at the body's centre, rotated like the body. */
  #withBodyTransform(pose: Readonly<Pose>, paint: () => void): void {
    const ctx = this.#ctx;
    const screen = this.viewport.toScreen(pose, this.#screenPoint);
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(-pose.angle);
    paint();
    ctx.restore();
  }

  #paintBackdrop(): void {
    const ctx = requireContext(this.#backdrop);
    ctx.setTransform(this.#pixelRatio, 0, 0, this.#pixelRatio, 0, 0);
    paintSky(ctx, this.viewport);
    paintIsland(ctx, this.viewport);
    paintFulcrum(ctx, this.viewport);
  }
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D is not supported');
  }
  return ctx;
}
