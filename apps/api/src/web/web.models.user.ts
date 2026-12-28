import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { groupWrites } from './web.writes.group';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** res.groups (res_groups.py), backed by the Role and RoleInheritance tables. */
export const groupModel: ModelDescriptor = {
  model: 'res.groups',
  order: 'name, id',
  writes: groupWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    sequence: { type: 'integer', string: 'Sequence' },
    implied_ids: { type: 'many2many', string: 'Inherits', relation: 'res.groups' },
    user_ids: { type: 'many2many', string: 'Users', relation: 'res.users' },
    privilege_id: { type: 'many2one', string: 'Scope', relation: 'res.groups.privilege' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.role.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        sequence: true,
        privilegeId: true,
        privilege: { select: { id: true, name: true } },
        implies: { select: { impliedRoleId: true } },
        users: { select: { userId: true } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          sequence: row.sequence ?? 10,
          implied_ids: row.implies.map((edge) => Number(edge.impliedRoleId)),
          user_ids: row.users.map((membership) => Number(membership.userId)),
          privilege_id: row.privilege
            ? [Number(row.privilege.id), resolveTranslatedText(row.privilege.name) ?? '']
            : row.privilegeId === null
              ? false
              : Number(row.privilegeId),
        };
        return [row.id, record] as const;
      }),
    );
  },
};

/** res.users (res_users.py), with the partner and company relations it reads. */
export const userModel: ModelDescriptor = {
  model: 'res.users',
  order: 'name, login',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name' },
    display_name: { type: 'char', string: 'Display Name' },
    login: { type: 'char', string: 'Login', required: true },
    active: { type: 'boolean', string: 'Active' },
    partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    company_ids: { type: 'many2many', string: 'Companies', relation: 'res.company' },
    group_ids: { type: 'many2many', string: 'Groups', relation: 'res.groups' },
    action_id: { type: 'many2one', string: 'Home Action', relation: 'ir.actions.actions' },
    email: { type: 'char', string: 'Email' },
    lang: { type: 'selection', string: 'Language' },
    tz: { type: 'selection', string: 'Timezone' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.user.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        login: true,
        active: true,
        defaultCompanyId: true,
        partner: {
          select: { id: true, name: true, email: true, language: true, timezone: true },
        },
        defaultCompany: { select: { id: true, name: true } },
        companies: { select: { companyId: true } },
        roles: { select: { roleId: true } },
        action: { select: { id: true, name: true } },
      },
      orderBy: { id: 'asc' },
    });
    return new Map(
      rows.map((row) => {
        const name = row.partner.name ?? row.login;
        const companyIds = new Set<bigint>([
          row.defaultCompanyId,
          ...row.companies.map((membership) => membership.companyId),
        ]);
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          login: row.login,
          active: row.active ?? true,
          partner_id: [Number(row.partner.id), row.partner.name ?? ''],
          company_id: [Number(row.defaultCompany.id), row.defaultCompany.name],
          company_ids: [...companyIds].map(Number),
          group_ids: row.roles.map((membership) => Number(membership.roleId)),
          action_id: row.action
            ? [Number(row.action.id), resolveTranslatedText(row.action.name) ?? '']
            : false,
          email: row.partner.email ?? false,
          lang: row.partner.language ?? false,
          tz: row.partner.timezone ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
