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

export interface VnReportLoadCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly identifiers: number;
}

export type MutableReportCounts = { -readonly [K in keyof VnReportLoadCounts]: number };

export interface VnReportLoadResult {
  readonly created: VnReportLoadCounts;
  readonly existing: VnReportLoadCounts;
  readonly warnings: readonly string[];
}

export interface VnReportLoadState {
  readonly created: MutableReportCounts;
  readonly existing: MutableReportCounts;
}

export const emptyReportCounts = (): MutableReportCounts => ({
  reports: 0,
  columns: 0,
  lines: 0,
  expressions: 0,
  identifiers: 0,
});
