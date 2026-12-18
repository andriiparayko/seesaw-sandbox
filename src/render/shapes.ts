/** Small Canvas 2D drawing helpers shared by the scene painters. */

export function roundedRect(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; width: number; height: number },
  radius: number,
): void {
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, radius);
}

/** Centered square of the given edge, at the current transform origin. */
export function centeredSquare(ctx: CanvasRenderingContext2D, edge: number, radius: number): void {
  roundedRect(ctx, { x: -edge / 2, y: -edge / 2, width: edge, height: edge }, radius);
}
