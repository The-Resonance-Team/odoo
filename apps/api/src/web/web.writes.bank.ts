import type { ModelWrites, WriteClient } from './web.writes';

/** The columns the partner-bank sanitize hook reads and writes. */
interface PartnerBankRow {
  readonly id: bigint;
  readonly accountNumber: string;
  readonly bankBic: string | null;
}

interface PartnerBankDelegate {
  findMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
    readonly select: Record<string, unknown>;
  }): Promise<PartnerBankRow[]>;
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

function partnerBankDelegate(tx: WriteClient): PartnerBankDelegate {
  const delegate = tx.partnerBankAccount;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate partnerBankAccount is missing');
  }
  return delegate as PartnerBankDelegate;
}

/** Odoo's sanitize_account_number: strip non-word chars and uppercase. */
export function sanitizeAccountNumber(value: string): string {
  return value.replace(/\W+/g, '').toUpperCase();
}

/**
 * Keep the stored sanitized account number and the uppercased BIC in sync with
 * the written values. Odoo 20: res_partner_bank.py, _sanitize_vals and the
 * stored computes around account_number/bank_bic.
 */
export async function syncPartnerBankSanitized(
  tx: WriteClient,
  ids: readonly bigint[],
): Promise<void> {
  if (ids.length === 0) return;
  const delegate = partnerBankDelegate(tx);
  const rows = await delegate.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, accountNumber: true, bankBic: true },
  });
  await Promise.all(
    rows.map((row) => {
      const sanitizedAccountNumber = sanitizeAccountNumber(row.accountNumber);
      const bankBic = row.bankBic === null ? null : row.bankBic.toUpperCase();
      const data: Record<string, unknown> = { sanitizedAccountNumber };
      if (bankBic !== row.bankBic) data.bankBic = bankBic;
      return delegate.update({ where: { id: row.id }, data });
    }),
  );
}

/**
 * res.partner.bank (res_partner_bank.py) writes: the stored columns the read
 * surface projects. Sanitization runs after create/write to keep the unique
 * sanitized number and the BIC canonical.
 */
export const partnerBankWrites: ModelWrites = {
  prismaModel: 'partnerBankAccount',
  columns: {
    account_number: 'accountNumber',
    holder_name: 'holderName',
    bank_name: 'bankName',
    street: 'street',
    street2: 'street2',
    zip: 'postalCode',
    city: 'city',
    bank_bic: 'bankBic',
    clearing_number: 'clearingNumber',
    note: 'note',
    active: 'active',
    allow_out_payment: 'allowOutgoingPayment',
    sequence: 'sequence',
  },
  many2one: {
    partner_id: 'partnerId',
    company_id: 'companyId',
    country_id: 'countryId',
    state_id: 'regionId',
    clearing_label_id: 'clearingLabelId',
  },
  defaults: { active: true, allowOutgoingPayment: false, sequence: 10 },
  afterCreate: (tx, id) => syncPartnerBankSanitized(tx, [id]),
  afterWrite: syncPartnerBankSanitized,
};
