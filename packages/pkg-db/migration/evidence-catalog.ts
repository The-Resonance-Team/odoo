import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { discoverMigrationEvidence, invalidateMigrationCheckpoints } from './checkpoint';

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

/** Probe the old evidence path in a rollback-only transaction on an owned fixture. */
export async function probeLegacyEvidence(db: PrismaClient): Promise<{
  blocked: boolean;
  checkpointInvalidated: boolean;
  legacyValue: string | null;
}> {
  const installation = `legacy-probe-${randomUUID()}`;
  const scope = 'legacy-probe-scope';
  const identity = {
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'legacy-probe-plan',
  };
  const rollback = new Error('legacy probe rollback');
  let result: {
    blocked: boolean;
    checkpointInvalidated: boolean;
    legacyValue: string | null;
  } = {
    blocked: false,
    checkpointInvalidated: false,
    legacyValue: null,
  };
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installation}))`;
      const checkpoint = await tx.migrationCheckpoint.create({
        data: {
          sourceInstallation: installation,
          scope,
          batchKey: 'legacy-probe-batch',
          sourceVersion: '20.0',
          addonProfile: 'synthetic',
          scriptVersion: 'probe',
          contentHash: 'synthetic',
          mappedCount: 1,
        },
      });
      await tx.migrationCheckpointIdentity.create({
        data: {
          checkpointId: checkpoint.id,
          sourceInstallation: installation,
          ...identity,
        },
      });
      await tx.migrationUnresolvedReference.create({
        data: {
          sourceInstallation: installation,
          ...identity,
          sourceValue: 'legacy-preserved',
          scope,
        },
      });
      const state = await discoverMigrationEvidence(tx, installation, scope, [identity], []);
      await invalidateMigrationCheckpoints(tx, installation, scope, state);
      const remaining = await tx.migrationCheckpoint.findUnique({
        where: { id: checkpoint.id },
      });
      const legacy = await tx.migrationUnresolvedReference.findFirst({
        where: { sourceInstallation: installation, scope },
        select: { sourceValue: true },
      });
      result = {
        blocked: state.blocked,
        checkpointInvalidated: remaining === null,
        legacyValue: legacy?.sourceValue ?? null,
      };
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  return result;
}
