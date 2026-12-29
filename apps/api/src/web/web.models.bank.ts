import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { partnerBankWrites } from './web.writes.bank';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function partnerBankDisplayName(accountNumber: string, bankName: string | null): string {
  return bankName ? `${accountNumber} - ${bankName}` : accountNumber;
}

/**
 * res.partner.bank (res_partner_bank.py), served from the PartnerBankAccount
 * table. Display name follows Odoo's account number / bank name formatting; the
 * bank details are stored directly on the account in Odoo 20.
 */
export const partnerBankModel: ModelDescriptor = {
  model: 'res.partner.bank',
  order: 'sequence, id',
  writes: partnerBankWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    active: { type: 'boolean', string: 'Active' },
    account_number: { type: 'char', string: 'Account Number', required: true },
    sanitized_account_number: { type: 'char', string: 'Sanitized Account Number', readonly: true },
    holder_name: { type: 'char', string: 'Holder Name' },
    partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner', required: true },
    allow_out_payment: { type: 'boolean', string: 'Trust Bank Account' },
    bank_name: { type: 'char', string: 'Bank Name' },
    street: { type: 'char', string: 'Street' },
    street2: { type: 'char', string: 'Street2' },
    zip: { type: 'char', string: 'Zip' },
    city: { type: 'char', string: 'City' },
    state_id: { type: 'many2one', string: 'Fed. State', relation: 'res.country.state' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    country_code: { type: 'char', string: 'Country Code' },
    bank_bic: { type: 'char', string: 'BIC/SWIFT' },
    clearing_label_id: {
      type: 'many2one',
      string: 'Clearing Label',
      relation: 'clearing.label',
      required: true,
    },
    clearing_number: { type: 'char', string: 'Clearing Number' },
    sequence: { type: 'integer', string: 'Sequence' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    note: { type: 'text', string: 'Notes' },
    display_name: { type: 'char', string: 'Display Name' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.partnerBankAccount.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        active: true,
        accountNumber: true,
        sanitizedAccountNumber: true,
        holderName: true,
        partner: { select: { id: true, name: true } },
        allowOutgoingPayment: true,
        bankName: true,
        street: true,
        street2: true,
        postalCode: true,
        city: true,
        region: { select: { id: true, name: true } },
        country: { select: { id: true, name: true, code: true } },
        bankBic: true,
        clearingLabel: { select: { id: true, name: true } },
        clearingNumber: true,
        sequence: true,
        company: { select: { id: true, name: true } },
        note: true,
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          active: row.active ?? true,
          account_number: row.accountNumber,
          sanitized_account_number: row.sanitizedAccountNumber ?? false,
          holder_name: row.holderName ?? false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          allow_out_payment: row.allowOutgoingPayment ?? false,
          bank_name: row.bankName ?? false,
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
          country_code: row.country?.code ?? false,
          bank_bic: row.bankBic ?? false,
          clearing_label_id: row.clearingLabel
            ? [Number(row.clearingLabel.id), row.clearingLabel.name]
            : false,
          clearing_number: row.clearingNumber ?? false,
          sequence: row.sequence ?? 10,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          note: row.note ?? false,
          display_name: partnerBankDisplayName(row.accountNumber, row.bankName),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
