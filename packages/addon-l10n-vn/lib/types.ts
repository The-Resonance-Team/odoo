import type { PrismaClient } from '@prisma/client';

export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$extends' | '$on' | '$use'>;

export interface VnLoadCounts {
  readonly taxGroups: number;
  readonly tags: number;
  readonly accounts: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly filiation: number;
  readonly rateVersions: number;
  readonly identifiers: number;
}

export type MutableCounts = { -readonly [K in keyof VnLoadCounts]: number };

export interface VnLoadRequest {
  readonly companyId: bigint;
}

export interface VnLoadResult {
  readonly created: VnLoadCounts;
  readonly existing: VnLoadCounts;
  readonly warnings: readonly string[];
}

export interface VnLoadCtx {
  readonly tx: Tx;
  readonly rootId: bigint;
  readonly rootNs: string;
  readonly namespaces: readonly string[];
  readonly canCreate: boolean;
  readonly vnId: bigint;
  readonly created: MutableCounts;
  readonly existing: MutableCounts;
  readonly warnings: string[];
}

export const emptyCounts = (): MutableCounts => ({
  taxGroups: 0,
  tags: 0,
  accounts: 0,
  taxes: 0,
  repartitionLines: 0,
  filiation: 0,
  rateVersions: 0,
  identifiers: 0,
});
