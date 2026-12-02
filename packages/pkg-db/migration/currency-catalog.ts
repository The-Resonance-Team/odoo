import type { PrismaClient } from '@prisma/client';

type FkRow = { source_table: string; target_table: string; on_delete: string };

/** The three named currency observations on a verified owned fixture. */
export function currencyCatalog(
  db: PrismaClient,
  guard: () => Promise<void>,
  fkRules: (sourceTable: string) => Promise<FkRow[]>,
) {
  return {
    async currencyMappingFor(installation: string, recordId: string) {
      await guard();
      return db.migrationCurrencyMapping.findFirst({
        where: { sourceInstallation: installation, sourceRecordId: recordId },
        select: { currencyId: true },
      });
    },
    async currencyFor(id: bigint) {
      await guard();
      return db.currency.findUnique({
        where: { id },
        select: { code: true, symbol: true },
      });
    },
    async currencyRelationContract() {
      await guard();
      const rows = await fkRules('MigrationCurrencyMapping');
      const mapping = rows.find((row) => row.target_table === 'Currency');
      return mapping
        ? { mappingTarget: mapping.target_table, mappingOnDelete: mapping.on_delete }
        : null;
    },
  };
}
