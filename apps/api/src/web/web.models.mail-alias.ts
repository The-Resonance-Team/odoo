import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function modelLabel(name: unknown, technicalName: string): string {
  return resolveTranslatedText(name) ?? technicalName;
}

/**
 * mail.alias (mail_alias.py), served from the MailAlias table. Read-only:
 * aliases are created and owned by the mixin on their parent records.
 */
export const mailAliasModel: ModelDescriptor = {
  model: 'mail.alias',
  order: 'alias_model_id, alias_name',
  fields: {
    id: { type: 'integer', string: 'ID' },
    display_name: { type: 'char', string: 'Display Name' },
    alias_name: { type: 'char', string: 'Alias Name' },
    alias_full_name: { type: 'char', string: 'Alias Email' },
    alias_domain_id: { type: 'many2one', string: 'Alias Domain', relation: 'mail.alias.domain' },
    alias_domain: { type: 'char', string: 'Alias domain name' },
    alias_model_id: {
      type: 'many2one',
      string: 'Aliased Model',
      relation: 'ir.model',
      required: true,
    },
    alias_defaults: { type: 'text', string: 'Default Values', required: true },
    alias_force_thread_id: { type: 'integer', string: 'Record Thread ID' },
    alias_parent_model_id: { type: 'many2one', string: 'Parent Model', relation: 'ir.model' },
    alias_parent_thread_id: { type: 'integer', string: 'Parent Record Thread ID' },
    alias_contact: {
      type: 'selection',
      string: 'Alias Contact Security',
      required: true,
      selection: [
        ['everyone', 'Everyone'],
        ['partners', 'Authenticated Partners'],
        ['followers', 'Followers only'],
      ],
    },
    alias_incoming_local: { type: 'boolean', string: 'Local-part based incoming detection' },
    alias_status: {
      type: 'selection',
      string: 'Alias Status',
      selection: [
        ['not_tested', 'Not Tested'],
        ['valid', 'Valid'],
        ['invalid', 'Invalid'],
      ],
    },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.mailAlias.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        aliasName: true,
        aliasFullName: true,
        aliasDefaults: true,
        aliasForceThreadId: true,
        aliasParentThreadId: true,
        aliasContact: true,
        aliasIncomingLocal: true,
        aliasStatus: true,
        aliasDomain: { select: { id: true, name: true } },
        aliasModel: { select: { id: true, technicalName: true, name: true } },
        aliasParentModel: { select: { id: true, technicalName: true, name: true } },
      },
      orderBy: [{ aliasModelId: 'asc' }, { aliasName: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const aliasDomainName = row.aliasDomain?.name ?? false;
        const record: OrmRecord = {
          id: Number(row.id),
          display_name: row.aliasName ?? row.aliasFullName ?? '',
          alias_name: row.aliasName ?? false,
          alias_full_name: row.aliasFullName ?? false,
          alias_domain_id: row.aliasDomain
            ? [Number(row.aliasDomain.id), row.aliasDomain.name]
            : false,
          alias_domain: aliasDomainName,
          alias_model_id: row.aliasModel
            ? [
                Number(row.aliasModel.id),
                modelLabel(row.aliasModel.name, row.aliasModel.technicalName),
              ]
            : false,
          alias_defaults: row.aliasDefaults,
          alias_force_thread_id: row.aliasForceThreadId ?? false,
          alias_parent_model_id: row.aliasParentModel
            ? [
                Number(row.aliasParentModel.id),
                modelLabel(row.aliasParentModel.name, row.aliasParentModel.technicalName),
              ]
            : false,
          alias_parent_thread_id: row.aliasParentThreadId ?? false,
          alias_contact: row.aliasContact,
          alias_incoming_local: row.aliasIncomingLocal ?? false,
          alias_status: row.aliasStatus ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
