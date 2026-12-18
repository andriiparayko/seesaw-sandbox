/**
 * Scene painters. Each one draws a single element in CSS pixels; the caller sets up position
 * and rotation, so the painters stay free of world/screen conversion.
 */
import { CRATES, type CrateKind, ISLAND, SEESAW } from '@/config';
import { centeredSquare, roundedRect } from './shapes';
import { theme } from './theme';
import type { Viewport } from './Viewport';

const GRASS_THICKNESS = 0.16;
/** How far the island's rocky underside hangs below its surface, in island depths. */
const UNDERSIDE_DEPTH = 2.6;
const SUN = { x: 4.6, y: 5.6, radius: 1.3 };
const SHADOW_OFFSET = { x: 0.05, y: 0.08 };
const CRATE_CORNER = 0.12;
const CRATE_INSET = 0.14;
const LABEL_SIZE = 0.4;

export function paintSky(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, viewport.height);
  gradient.addColorStop(0, theme.sky.top);
  gradient.addColorStop(1, theme.sky.bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewport.width, viewport.height);

  const sun = viewport.toScreen(SUN);
  ctx.fillStyle = theme.sun;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, SUN.radius * viewport.scale, 0, Math.PI * 2);
  ctx.fill();
}

/** Grass-topped slab with a tapering rocky underside, so it reads as floating. */
export function paintIsland(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
  const s = viewport.scale;
  const left = viewport.toScreen({ x: -ISLAND.halfWidth, y: 0 });
  const width = ISLAND.halfWidth * 2 * s;
  const depth = ISLAND.depth * s;
  const tipY = left.y + depth * UNDERSIDE_DEPTH;
  const centerX = left.x + width / 2;

  ctx.fillStyle = theme.island.soilDark;
  ctx.beginPath();
  ctx.moveTo(left.x + width * 0.04, left.y + depth);
  ctx.quadraticCurveTo(left.x + width * 0.2, tipY, centerX, tipY);
  ctx.quadraticCurveTo(left.x + width * 0.8, tipY, left.x + width * 0.96, left.y + depth);
  ctx.fill();

  ctx.fillStyle = theme.island.soil;
  roundedRect(ctx, { x: left.x, y: left.y, width, height: depth }, depth * 0.35);
  ctx.fill();

  ctx.fillStyle = theme.island.grass;
  roundedRect(
    ctx,
    { x: left.x, y: left.y, width, height: GRASS_THICKNESS * s },
    GRASS_THICKNESS * s,
  );
  ctx.fill();
}

export function paintFulcrum(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
  const s = viewport.scale;
  const base = viewport.toScreen({ x: 0, y: 0 });
  const halfBase = SEESAW.fulcrumHalfBase * s;
  const height = SEESAW.fulcrumHeight * s;

  ctx.fillStyle = theme.fulcrum.fill;
  ctx.beginPath();
  ctx.moveTo(base.x - halfBase, base.y);
  ctx.lineTo(base.x + halfBase, base.y);
  ctx.lineTo(base.x, base.y - height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = theme.fulcrum.highlight;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - height);
  ctx.lineTo(base.x + halfBase * 0.45, base.y);
  ctx.lineTo(base.x, base.y);
  ctx.closePath();
  ctx.fill();
}

/** The plank at the current transform origin (its centre), with grain lines and the pivot. */
export function paintPlank(ctx: CanvasRenderingContext2D, scale: number): void {
  const length = SEESAW.plankLength * scale;
  const thickness = SEESAW.plankThickness * scale;
  const rect = { x: -length / 2, y: -thickness / 2, width: length, height: thickness };

  roundedRect(ctx, rect, thickness / 2);
  ctx.fillStyle = theme.plank.fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1, thickness * 0.1);
  ctx.strokeStyle = theme.plank.edge;
  ctx.stroke();

  ctx.strokeStyle = theme.plank.grain;
  ctx.lineWidth = Math.max(1, thickness * 0.06);
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, -thickness * 0.12);
  ctx.lineTo(-length * 0.08, -thickness * 0.12);
  ctx.moveTo(length * 0.12, thickness * 0.14);
  ctx.lineTo(length * 0.4, thickness * 0.14);
  ctx.stroke();

  ctx.fillStyle = theme.pivot;
  ctx.beginPath();
  ctx.arc(0, thickness / 2, thickness * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

const QUARTER_TURN = Math.PI / 2;

/** The multiple of 90° closest to `angle`: the crate side that currently faces up. */
const nearestQuarterTurn = (angle: number): number =>
  Math.round(angle / QUARTER_TURN) * QUARTER_TURN;

/**
 * A crate at the current transform origin (its centre): body, inner frame and weight label.
 * The label is printed on all four sides in effect: it turns with the side facing up, so a
 * toppled "6" never reads as "9".
 */
export function paintCrate(
  ctx: CanvasRenderingContext2D,
  kind: CrateKind,
  scale: number,
  angle: number,
): void {
  const { edge: edgeMetres, mass } = CRATES[kind];
  const colors = theme.crates[kind];
  const edge = edgeMetres * scale;

  centeredSquare(ctx, edge, edge * CRATE_CORNER);
  ctx.fillStyle = colors.fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1, edge * 0.05);
  ctx.strokeStyle = colors.edge;
  ctx.stroke();

  const inner = edge * (1 - CRATE_INSET * 2);
  centeredSquare(ctx, inner, inner * CRATE_CORNER);
  ctx.lineWidth = Math.max(1, edge * 0.035);
  ctx.stroke();

  ctx.save();
  ctx.rotate(nearestQuarterTurn(angle));
  ctx.fillStyle = colors.label;
  ctx.font = `800 ${Math.round(edge * LABEL_SIZE)}px ${theme.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(mass), 0, edge * 0.03);
  ctx.restore();
}

/** Flat drop shadow of a crate, drawn before the crate itself (same transform). */
export function paintCrateShadow(
  ctx: CanvasRenderingContext2D,
  kind: CrateKind,
  scale: number,
): void {
  const edge = CRATES[kind].edge * scale;
  ctx.save();
  ctx.translate(SHADOW_OFFSET.x * scale, SHADOW_OFFSET.y * scale);
  centeredSquare(ctx, edge, edge * CRATE_CORNER);
  ctx.fillStyle = theme.shadow;
  ctx.fill();
  ctx.restore();
}

/** Highlight of the crate being held. */
export function paintHeldOutline(
  ctx: CanvasRenderingContext2D,
  kind: CrateKind,
  scale: number,
): void {
  const edge = CRATES[kind].edge * scale;
  const outline = edge + Math.max(4, edge * 0.12);
  centeredSquare(ctx, outline, outline * CRATE_CORNER);
  ctx.lineWidth = Math.max(2, edge * 0.05);
  ctx.strokeStyle = theme.heldOutline;
  ctx.stroke();
}
