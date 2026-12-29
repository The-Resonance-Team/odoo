import { computePartnerDisplayName } from '@odoo/addon-base';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { partnerWrites } from './web.writes.partner';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * res.partner (res_partner.py), served from the Partner table. display_name is
 * the ported _compute_display_name over the parent and commercial partner
 * names; address formatting is not projected yet.
 */
export const partnerModel: ModelDescriptor = {
  model: 'res.partner',
  order: 'complete_name, id',
  writes: partnerWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name' },
    display_name: { type: 'char', string: 'Display Name' },
    complete_name: { type: 'char', string: 'Complete Name' },
    type: {
      type: 'selection',
      string: 'Address Type',
      selection: [
        ['contact', 'Contact'],
        ['invoice', 'Invoice Address'],
        ['delivery', 'Delivery Address'],
        ['other', 'Other Address'],
      ],
    },
    active: { type: 'boolean', string: 'Active' },
    is_company: { type: 'boolean', string: 'Is a Company' },
    parent_id: { type: 'many2one', string: 'Related Company', relation: 'res.partner' },
    commercial_partner_id: {
      type: 'many2one',
      string: 'Commercial Entity',
      relation: 'res.partner',
    },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    email: { type: 'char', string: 'Email' },
    phone: { type: 'char', string: 'Phone' },
    street: { type: 'char', string: 'Street' },
    street2: { type: 'char', string: 'Street2' },
    zip: { type: 'char', string: 'Zip' },
    city: { type: 'char', string: 'City' },
    state_id: { type: 'many2one', string: 'State', relation: 'res.country.state' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    vat: { type: 'char', string: 'Tax ID' },
    website: { type: 'char', string: 'Website Link' },
    function: { type: 'char', string: 'Job Position' },
    lang: { type: 'selection', string: 'Language' },
    tz: { type: 'selection', string: 'Timezone' },
    color: { type: 'integer', string: 'Color Index' },
    category_id: { type: 'many2many', string: 'Tags', relation: 'res.partner.category' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.partner.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        completeName: true,
        type: true,
        isCompany: true,
        active: true,
        parentId: true,
        parent: { select: { id: true, name: true } },
        commercialPartner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        email: true,
        phone: true,
        street: true,
        street2: true,
        postalCode: true,
        city: true,
        country: { select: { id: true, name: true } },
        region: { select: { id: true, name: true } },
        taxIdentifier: true,
        website: true,
        jobTitle: true,
        language: true,
        timezone: true,
        color: true,
        categories: {
          select: {
            categoryId: true,
            category: { select: { id: true } },
          },
        },
      },
      orderBy: [{ completeName: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const displayName = computePartnerDisplayName({
          id: row.id,
          name: row.name,
          type: row.type,
          isCompany: row.isCompany,
          parentId: row.parentId,
          parentName: row.parent?.name ?? null,
          commercialCompanyName: row.commercialPartner?.name ?? null,
          email: row.email,
        });
        const commercialId = row.commercialPartner?.id ?? row.id;
        const commercialName = row.commercialPartner?.name ?? row.name ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name ?? '',
          display_name: displayName,
          complete_name: row.completeName ?? displayName,
          type: row.type ?? 'contact',
          active: row.active ?? true,
          is_company: row.isCompany ?? false,
          parent_id: row.parent
            ? [Number(row.parent.id), row.parent.name ?? '']
            : row.parentId === null
              ? false
              : Number(row.parentId),
          commercial_partner_id: [Number(commercialId), commercialName],
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          email: row.email ?? false,
          phone: row.phone ?? false,
          street: row.street ?? false,
          street2: row.street2 ?? false,
          zip: row.postalCode ?? false,
          city: row.city ?? false,
          state_id: row.region
            ? [Number(row.region.id), resolveTranslatedText(row.region.name) ?? '']
            : false,
          country_id: row.country
            ? [Number(row.country.id), resolveTranslatedText(row.country.name) ?? '']
            : false,
          vat: row.taxIdentifier ?? false,
          website: row.website ?? false,
          function: row.jobTitle ?? false,
          lang: row.language ?? false,
          tz: row.timezone ?? false,
          color: row.color ?? false,
          category_id: (row.categories ?? []).map((edge) =>
            Number(edge.category?.id ?? edge.categoryId),
          ),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
