import type { CrateKind } from '@/config';

/** Rigid-body handle; stable for the lifetime of the body. */
export type BodyId = number;

export interface CrateInfo {
  readonly id: BodyId;
  readonly kind: CrateKind;
}
