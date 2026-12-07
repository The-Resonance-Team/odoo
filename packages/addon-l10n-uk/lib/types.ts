import type { PrismaClient } from '@prisma/client';

export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$extends' | '$on' | '$use'>;

export interface UkLoadCounts {
  readonly taxGroups: number;
  readonly countryGroups: number;
  readonly tags: number;
  readonly accounts: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionTaxes: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly filiation: number;
  readonly alternatives: number;
  readonly rateVersions: number;
  readonly identifiers: number;
}

export type MutableCounts = { -readonly [K in keyof UkLoadCounts]: number };

export interface UkLoadRequest {
  readonly companyId: bigint;
}

export interface UkLoadResult {
  readonly created: UkLoadCounts;
  readonly existing: UkLoadCounts;
  readonly warnings: readonly string[];
}

export interface UkLoadCtx {
  readonly tx: Tx;
  readonly rootId: bigint;
  readonly rootNs: string;
  readonly namespaces: readonly string[];
  readonly canCreate: boolean;
  readonly ukId: bigint;
  /** The company is Northern Ireland: the post-load hook activates NI taxes and position. */
  readonly niActivation: boolean;
  readonly created: MutableCounts;
  readonly existing: MutableCounts;
  readonly warnings: string[];
}

export const emptyCounts = (): MutableCounts => ({
  taxGroups: 0,
  countryGroups: 0,
  tags: 0,
  accounts: 0,
  fiscalPositions: 0,
  fiscalPositionTaxes: 0,
  taxes: 0,
  repartitionLines: 0,
  filiation: 0,
  alternatives: 0,
  rateVersions: 0,
  identifiers: 0,
});
