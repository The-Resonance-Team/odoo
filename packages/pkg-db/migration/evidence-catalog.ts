import type { PrismaClient } from '@prisma/client';

export interface EvidenceDetail {
  readonly sourceInstallation: string;
  readonly sourceModel: string;
  readonly sourceRecordId: string;
  readonly sourceKind: string;
  readonly sourceValue: string;
}

export async function readEvidenceDetails(
  db: PrismaClient,
  scope: string,
): Promise<EvidenceDetail[]> {
  const select = {
    sourceInstallation: true,
    sourceModel: true,
    sourceRecordId: true,
    sourceValue: true,
  } as const;
  const [legacy, typed] = await Promise.all([
    db.migrationUnresolvedReference.findMany({ where: { scope }, select }),
    db.migrationTypedEvidence.findMany({
      where: { scope },
      select: { ...select, sourceKind: true },
    }),
  ]);
  return [...legacy.map((row) => ({ ...row, sourceKind: 'legacy-untyped' })), ...typed];
}

export async function countEvidence(db: PrismaClient, scope?: string): Promise<number> {
  const where = scope ? { scope } : {};
  const [legacy, typed] = await Promise.all([
    db.migrationUnresolvedReference.count({ where }),
    db.migrationTypedEvidence.count({ where }),
  ]);
  return legacy + typed;
}
