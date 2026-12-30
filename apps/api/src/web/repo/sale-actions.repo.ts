import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';
import { groupIdsOf } from '../web.groups';
import { authorizeWriteAccess } from '../web.writes.policy';

export async function saleWriter(
  prisma: PrismaService,
  userId: bigint,
  action: 'locking' | 'invoicing',
) {
  function denied(): never {
    throw new ForbiddenException(`Sale order ${action} access denied`);
  }
  await authorizeWriteAccess(prisma, 'internal', userId);
  const user = await prisma.client.user.findUnique({
    where: { id: userId },
    select: {
      active: true,
      isShared: true,
      partnerId: true,
      defaultCompanyId: true,
      companies: { select: { companyId: true } },
    },
  });
  if (user?.active !== true || user.isShared === true) denied();
  const groups = await groupIdsOf(prisma, userId);
  const identifiers = await prisma.client.externalIdentifier.findMany({
    where: { modelName: 'res.groups', recordId: { in: [...groups] } },
    select: { module: true, name: true, modelName: true, recordId: true },
  });
  const roles = new Set(
    identifiers
      .filter(
        (row) =>
          row.modelName === 'res.groups' && row.recordId !== null && groups.has(row.recordId),
      )
      .map((row) => `${row.module}.${row.name}`),
  );
  const all =
    roles.has('sales_team.group_sale_manager') ||
    roles.has('sales_team.group_sale_salesman_all_leads') ||
    roles.has('account.group_account_invoice') ||
    (userId === 1n && roles.has('base.group_system'));
  if (
    !roles.has('base.group_user') ||
    roles.has('base.group_public') ||
    (!all && !roles.has('sales_team.group_sale_salesman'))
  )
    denied();
  const companies = new Set([user.defaultCompanyId, ...user.companies.map((row) => row.companyId)]);
  return {
    partnerId: user.partnerId,
    authorize<T extends { id: bigint; companyId: bigint; userId: bigint | null }>(
      ids: bigint[],
      rows: T[],
    ) {
      const byId = new Map(rows.map((row) => [row.id, row]));
      return ids.map((id) => {
        const row = byId.get(id);
        if (!row) throw new BadRequestException(`sale.order record ${id} not found`);
        if (!companies.has(row.companyId) || (!all && row.userId !== null && row.userId !== userId))
          denied();
        return row;
      });
    },
  };
}
