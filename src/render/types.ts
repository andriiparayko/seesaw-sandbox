import type { CrateKind } from '@/config';
import type { BodyId } from '@/physics/types';
import type { Pose } from '@/shared/math';

export interface CrateFrame {
  readonly id: BodyId;
  readonly kind: CrateKind;
  readonly pose: Readonly<Pose>;
}

/** Everything that moves, for one rendered frame (world units). */
export interface Frame {
  readonly plank: Readonly<Pose>;
  readonly crates: readonly CrateFrame[];
  readonly heldId: BodyId | null;
}
