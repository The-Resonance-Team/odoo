import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * account.tax (account_tax.py), served from the AccountTax table. Minimal read
 * surface: identity, computation and the company/country scope the web client
 * needs to list and apply taxes.
 */
export const accountTaxModel: ModelDescriptor = {
  model: 'account.tax',
  order: 'sequence, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Tax Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    type_tax_use: {
      type: 'selection',
      string: 'Tax Type',
      selection: [
        ['sale', 'Sales'],
        ['purchase', 'Purchases'],
        ['none', 'None'],
      ],
      required: true,
    },
    amount_type: {
      type: 'selection',
      string: 'Tax Computation',
      selection: [
        ['group', 'Group of Taxes'],
        ['fixed', 'Fixed'],
        ['percent', 'Percentage'],
        ['division', 'Percentage Tax Included'],
      ],
      required: true,
    },
    amount: { type: 'float', string: 'Amount', required: true },
    active: { type: 'boolean', string: 'Active' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    tax_scope: {
      type: 'selection',
      string: 'Tax Scope',
      selection: [
        ['service', 'Services'],
        ['consu', 'Goods'],
      ],
    },
    sequence: { type: 'integer', string: 'Sequence', required: true },
    description: { type: 'html', string: 'Description' },
    invoice_label: { type: 'char', string: 'Label on Invoices' },
    price_include_override: {
      type: 'selection',
      string: 'Included in Price',
      selection: [
        ['tax_included', 'Tax Included'],
        ['tax_excluded', 'Tax Excluded'],
      ],
    },
    include_base_amount: { type: 'boolean', string: 'Affect Base of Subsequent Taxes' },
    is_base_affected: { type: 'boolean', string: 'Base Affected by Previous Taxes' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountTax.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        typeTaxUse: true,
        amountType: true,
        amount: true,
        active: true,
        company: { select: { id: true, name: true } },
        country: { select: { id: true, name: true } },
        taxScope: true,
        sequence: true,
        description: true,
        invoiceLabel: true,
        priceIncludeOverride: true,
        includeBaseAmount: true,
        isBaseAffected: true,
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          type_tax_use: row.typeTaxUse,
          amount_type: row.amountType,
          amount: Number(row.amount),
          active: row.active ?? true,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          country_id: row.country
            ? [Number(row.country.id), resolveTranslatedText(row.country.name) ?? '']
            : false,
          tax_scope: row.taxScope ?? false,
          sequence: row.sequence,
          description: resolveTranslatedText(row.description) ?? false,
          invoice_label: resolveTranslatedText(row.invoiceLabel) ?? false,
          price_include_override: row.priceIncludeOverride ?? false,
          include_base_amount: row.includeBaseAmount ?? false,
          is_base_affected: row.isBaseAffected ?? true,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
