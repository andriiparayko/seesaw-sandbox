/**
 * Every tunable of the game in one place. World units: metres, kilograms, seconds; y points up,
 * the fulcrum stands at x = 0 on the island surface (y = 0).
 */

export const CRATE_KINDS = ['small', 'medium', 'large'] as const;
export type CrateKind = (typeof CRATE_KINDS)[number];

export interface CrateSpec {
  readonly edge: number;
  readonly mass: number;
}

export const CRATES: Readonly<Record<CrateKind, CrateSpec>> = {
  small: { edge: 0.6, mass: 1 },
  medium: { edge: 0.85, mass: 3 },
  large: { edge: 1.15, mass: 6 },
};

export const ISLAND = {
  /** The ground is a floating island: crates pushed past its edge fall into the void. */
  halfWidth: 6.4,
  depth: 0.7,
} as const;

export const SEESAW = {
  plankLength: 9,
  plankThickness: 0.28,
  plankMass: 4,
  fulcrumHeight: 1.1,
  fulcrumHalfBase: 0.75,
  /** A little damping on the pivot, like a real bearing. */
  pivotDamping: 0.15,
} as const;

export const MATERIAL = {
  friction: 0.7,
  /** Slightly bouncy crates make landings and launches lively without jitter. */
  restitution: 0.08,
} as const;

export const SIMULATION = {
  gravity: 9.81,
  stepSeconds: 1 / 60,
  maxStepsPerFrame: 5,
  /** More iterations keep tall stacks stable. */
  solverIterations: 8,
  /** Crates below this height have fallen off the island and are removed. */
  killY: -12,
} as const;

/** Visible region of the world; the canvas fits it while keeping the aspect ratio. */
export const VIEW = {
  halfWidth: 7.6,
  top: 7.4,
  bottom: -2.2,
} as const;

export const SPAWN = {
  /** Height a crate dropped from the dock falls from. */
  skyY: 6.8,
  /** A crate dragged out of the dock never appears lower than this (it would hit the island). */
  minDragY: 3,
} as const;

export const GRAB = {
  /** How fast the grabbed point chases the pointer, 1/s. */
  stiffness: 14,
  /** Share of the velocity error corrected per step (0..1): lower is softer. */
  response: 0.6,
  /** Upper bound of the grab force, in multiples of the crate's weight. */
  maxForceInWeights: 40,
  /** Extra angular damping while held, so crates do not spin like propellers. */
  angularDamping: 3,
  /** Speed cap of a thrown crate, m/s. */
  maxThrowSpeed: 16,
  /** Pointer travel before a press on the dock turns into a drag, px. */
  dragThresholdPx: 6,
} as const;

/** The seesaw counts as level within this angle, radians (≈ 1°). */
export const LEVEL_TOLERANCE = 0.0175;
