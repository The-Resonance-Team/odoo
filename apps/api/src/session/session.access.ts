import { PrismaService } from '@odoo/pkg-db';

import { groupIdsOf } from '../web/web.groups';

/** Odoo's user-derived session flags and the `groups` dict. */
export interface AccessFlags {
  readonly is_admin: boolean;
  readonly is_system: boolean;
  readonly is_public: boolean;
  readonly is_internal_user: boolean;
  readonly is_regular_user: boolean;
  readonly groups: Record<string, boolean>;
}

/** The base groups the session flags read, by their Odoo external id. */
const BASE_GROUPS = {
  internal: 'base.group_user',
  admin: 'base.group_erp_manager',
  system: 'base.group_system',
  public: 'base.group_public',
  allow_export: 'base.group_allow_export',
} as const;

type BaseGroup = keyof typeof BASE_GROUPS;

/**
 * The record ids of the base groups that exist in this database. A group the
 * database does not have is simply absent: every membership check on it is
 * then false, as in Odoo when an xmlid is missing.
 */
async function baseGroupIds(prisma: PrismaService): Promise<Map<BaseGroup, bigint>> {
  const xmlids = Object.entries(BASE_GROUPS) as [BaseGroup, string][];
  const rows = await prisma.client.externalIdentifier.findMany({
    where: { module: 'base', name: { in: xmlids.map(([, name]) => name.split('.')[1]) } },
    select: { name: true, recordId: true },
  });
  const byName = new Map(rows.map((row) => [row.name, row.recordId]));
  const ids = new Map<BaseGroup, bigint>();
  for (const [group, xmlid] of xmlids) {
    const recordId = byName.get(xmlid.split('.')[1]);
    if (recordId !== null && recordId !== undefined) ids.set(group, recordId);
  }
  return ids;
}

/**
 * res.users._is_internal/_is_regular/_is_public/_is_system/_is_admin closed
 * over the role inheritance of the user. `_is_regular` is an internal user
 * that is not a light user: the rewrite has no light-group tier, so every
 * internal user is regular here.
 */
export async function accessFlagsOf(prisma: PrismaService, userId: bigint): Promise<AccessFlags> {
  const [groupIds, baseIds] = await Promise.all([groupIdsOf(prisma, userId), baseGroupIds(prisma)]);
  const member = (group: BaseGroup): boolean => {
    const id = baseIds.get(group);
    return id !== undefined && groupIds.has(id);
  };
  const is_internal_user = member('internal');
  const is_system = member('system');
  const is_admin = is_system || member('admin');
  return {
    is_admin,
    is_system,
    is_public: member('public'),
    is_internal_user,
    is_regular_user: is_internal_user,
    groups: { [BASE_GROUPS.allow_export]: member('allow_export') },
  };
}

/** The flags of an anonymous caller: Odoo's public user, without an account. */
export const ANONYMOUS_ACCESS: AccessFlags = {
  is_admin: false,
  is_system: false,
  is_public: true,
  is_internal_user: false,
  is_regular_user: false,
  groups: {},
};
