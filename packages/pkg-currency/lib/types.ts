/** Private shared types. The public seam is ../index.ts. */

export type RateRow = {
  readonly currency: bigint;
  readonly company: bigint | null;
  readonly day: string;
  readonly rate: number | null;
};

export type SelectedRate = {
  readonly rate: number;
  readonly day: string | null;
};
