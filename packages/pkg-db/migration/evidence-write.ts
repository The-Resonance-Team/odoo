import type { EvidenceRow, MigrationTx } from './checkpoint';

function evidenceKey(row: {
  readonly sourceModel: string;
  readonly sourceRecordId: string;
  readonly scope: string;
  readonly sourceKind?: string;
  readonly sourceValue: string;
}): string {
  return JSON.stringify([
    row.sourceModel,
    row.sourceRecordId,
    row.scope,
    row.sourceKind ?? 'source-value',
    row.sourceValue,
  ]);
}

export function distinctEvidence(rows: readonly EvidenceRow[]): EvidenceRow[] {
  return [...new Map(rows.map((row) => [evidenceKey(row), row])).values()];
}

export async function persistMigrationEvidence(
  raw: MigrationTx,
  installation: string,
  newEvidence: readonly EvidenceRow[],
): Promise<void> {
  if (newEvidence.length === 0) return;
  // Both callers hold the installation transaction lock. Compare complete
  // values, not hashes; bounded inserts avoid the PostgreSQL parameter limit.
  const existing = await raw.migrationTypedEvidence.findMany({
    where: {
      sourceInstallation: installation,
      scope: { in: [...new Set(newEvidence.map((row) => row.scope))] },
    },
    select: {
      sourceInstallation: true,
      sourceModel: true,
      sourceRecordId: true,
      sourceKind: true,
      sourceValue: true,
      scope: true,
    },
  });
  const known = new Set(
    existing.filter((row) => row.sourceInstallation === installation).map(evidenceKey),
  );
  const fresh = distinctEvidence(newEvidence)
    .filter((row) => !known.has(evidenceKey(row)))
    .map((row) => ({
      ...row,
      sourceInstallation: installation,
      sourceKind: row.sourceKind ?? 'source-value',
    }));
  const chunks = Array.from({ length: Math.ceil(fresh.length / 500) }, (_, index) =>
    fresh.slice(index * 500, (index + 1) * 500),
  );
  await chunks.reduce(async (previous, data) => {
    await previous;
    await raw.migrationTypedEvidence.createMany({ data });
  }, Promise.resolve());
}
