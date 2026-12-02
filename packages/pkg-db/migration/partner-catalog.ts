import type { PrismaClient } from '@prisma/client';
import { SELECT_PARTNER } from './partner';
import type { PartnerValues } from './partner';

type FkRow = { source_table: string; target_table: string; on_delete: string };

export interface PartnerCatalog {
  partnerMappingFor(installation: string, recordId: string): Promise<{ partnerId: bigint } | null>;
  partnerFor(id: bigint): Promise<PartnerValues | null>;
  partnerCount(): Promise<number>;
  partnerRelationContract(): Promise<{
    mappingTarget: string;
    mappingOnDelete: string;
    commercialTarget: string;
    commercialOnDelete: string;
  } | null>;
}

/** Named read-only observations on a verified owned fixture. */
export function partnerCatalog(
  db: PrismaClient,
  guard: () => Promise<void>,
  fkRules: (sourceTable: string) => Promise<FkRow[]>,
) {
  return {
    async partnerMappingFor(installation: string, recordId: string) {
      await guard();
      return db.migrationPartnerMapping.findFirst({
        where: {
          sourceInstallation: installation,
          sourceModel: 'res.partner',
          sourceRecordId: recordId,
        },
        select: { partnerId: true },
      });
    },
    async partnerFor(id: bigint) {
      await guard();
      return db.partner.findUnique({
        where: { id },
        select: SELECT_PARTNER,
      });
    },
    async partnerCount() {
      await guard();
      return db.partner.count();
    },
    async partnerRelationContract() {
      await guard();
      const mapping = (await fkRules('MigrationPartnerMapping')).find(
        (row) => row.target_table === 'Partner',
      );
      const rows = await db.$queryRaw<Array<{ target_table: string; on_delete: string }>>`
        SELECT ccu.table_name AS target_table, rc.delete_rule AS on_delete
        FROM pg_constraint pc
        JOIN information_schema.referential_constraints rc ON rc.constraint_name = pc.conname
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = pc.conname
        WHERE pc.conname = 'Partner_commercial_partner_id_fkey' AND pc.contype = 'f'
      `;
      const commercial = rows[0];
      if (!mapping || !commercial) return null;
      return {
        mappingTarget: mapping.target_table,
        mappingOnDelete: mapping.on_delete,
        commercialTarget: commercial.target_table,
        commercialOnDelete: commercial.on_delete,
      };
    },
  };
}
