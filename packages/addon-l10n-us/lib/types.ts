import type { PrismaClient } from '@prisma/client';

export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$extends' | '$on' | '$use'>;

export interface UsLoadCounts {
  readonly taxGroups: number;
  readonly tags: number;
  readonly accounts: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionTaxes: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly rateVersions: number;
  readonly identifiers: number;
}

export type MutableCounts = { -readonly [K in keyof UsLoadCounts]: number };

export interface UsLoadRequest {
  readonly companyId: bigint;
}

export interface UsLoadResult {
  readonly created: UsLoadCounts;
  readonly existing: UsLoadCounts;
  readonly warnings: readonly string[];
}

export interface UsLoadCtx {
  readonly tx: Tx;
  readonly rootId: bigint;
  readonly rootNs: string;
  readonly namespaces: readonly string[];
  readonly canCreate: boolean;
  readonly usId: bigint;
  readonly created: MutableCounts;
  readonly existing: MutableCounts;
  readonly warnings: string[];
}

export const emptyCounts = (): MutableCounts => ({
  taxGroups: 0,
  tags: 0,
  accounts: 0,
  fiscalPositions: 0,
  fiscalPositionTaxes: 0,
  taxes: 0,
  repartitionLines: 0,
  rateVersions: 0,
  identifiers: 0,
});
