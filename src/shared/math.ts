export interface Vec2 {
  x: number;
  y: number;
}

/** Position plus rotation (radians, counter-clockwise, y up). */
export interface Pose extends Vec2 {
  angle: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Interpolates angles along the shorter arc, so ±π wrap-around never spins a body. */
export function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

export function lerpPose(from: Readonly<Pose>, to: Readonly<Pose>, t: number, out: Pose): Pose {
  out.x = lerp(from.x, to.x, t);
  out.y = lerp(from.y, to.y, t);
  out.angle = lerpAngle(from.angle, to.angle, t);
  return out;
}

export const length = (v: Readonly<Vec2>): number => Math.hypot(v.x, v.y);

/** Scales `v` down to `max` length if it is longer (in place). */
export function limitLength(v: Vec2, max: number): Vec2 {
  const current = length(v);
  if (current > max) {
    v.x *= max / current;
    v.y *= max / current;
  }
  return v;
}

export const degrees = (radians: number): number => (radians * 180) / Math.PI;
