import { BadRequestException } from '@nestjs/common';

import type { FieldMap } from './web.fields';
import type { WriteClient } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/**
 * Minimal account.move.line field metadata, shared by its read descriptor and
 * the line_ids command target. Odoo 20:
 * addons/account/models/account_move_line.py at 67611077d3ee.
 * Related/computed parent fields are readonly in command values; date and ref
 * are related stored fields (not readonly=True in Odoo) and accept command
 * overrides without propagating an inverse write to the parent move.
 */
export const accountMoveLineFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'text', string: 'Description' },
  display_name: { type: 'char', string: 'Display Name', readonly: true },
  move_id: {
    type: 'many2one',
    string: 'Journal Entry',
    relation: 'account.move',
    required: true,
    readonly: true,
  },
  move_name: { type: 'char', string: 'Number', readonly: true },
  journal_id: {
    type: 'many2one',
    string: 'Journal',
    relation: 'account.journal',
    readonly: true,
  },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company', readonly: true },
  company_currency_id: {
    type: 'many2one',
    string: 'Company Currency',
    relation: 'res.currency',
    readonly: true,
  },
  currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
  account_id: { type: 'many2one', string: 'Account', relation: 'account.account' },
  partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner' },
  date: { type: 'date', string: 'Date' },
  invoice_date: { type: 'date', string: 'Invoice/Bill Date', readonly: true },
  date_maturity: { type: 'date', string: 'Due Date' },
  ref: { type: 'char', string: 'Reference' },
  sequence: { type: 'integer', string: 'Sequence' },
  parent_state: {
    type: 'selection',
    string: 'Status',
    readonly: true,
    selection: [
      ['draft', 'Draft'],
      ['posted', 'Posted'],
      ['cancel', 'Cancelled'],
    ],
  },
  display_type: {
    type: 'selection',
    string: 'Display Type',
    required: true,
    selection: [
      ['product', 'Product'],
      ['cogs', 'Cost of Goods Sold'],
      ['tax', 'Tax'],
      ['discount', 'Discount'],
      ['rounding', 'Rounding'],
      ['payment_term', 'Payment Term'],
      ['line_section', 'Section'],
      ['line_subsection', 'Subsection'],
      ['line_note', 'Note'],
      ['epd', 'Early Payment Discount'],
      ['non_deductible_product_total', 'Non Deductible Products Total'],
      ['non_deductible_product', 'Non Deductible Products'],
      ['non_deductible_tax', 'Non Deductible Tax'],
    ],
  },
  debit: { type: 'monetary', string: 'Debit' },
  credit: { type: 'monetary', string: 'Credit' },
  balance: { type: 'monetary', string: 'Balance' },
  amount_currency: { type: 'monetary', string: 'Amount in Currency' },
  amount_residual: { type: 'monetary', string: 'Residual Amount', readonly: true },
  amount_residual_currency: {
    type: 'monetary',
    string: 'Residual Amount in Currency',
    readonly: true,
  },
  reconciled: { type: 'boolean', string: 'Reconciled', readonly: true },
};

/** Writable Odoo scalar fields of account.move.line in line_ids commands. */
const accountMoveLineColumns = {
  name: 'name',
  date: 'date',
  date_maturity: 'dateMaturity',
  sequence: 'sequence',
  display_type: 'displayType',
  debit: 'debit',
  credit: 'credit',
  balance: 'balance',
  amount_currency: 'amountCurrency',
};

/** Writable Odoo many2one fields of account.move.line in line_ids commands. */
const accountMoveLineMany2one = {
  account_id: 'accountId',
  partner_id: 'partnerId',
};

/**
 * Odoo 20's line defaults for the stored columns needed here:
 * display_type '_compute_display_type' -> 'product'
 * (account_move_line.py:625-640), sequence '_compute_sequence' -> 100
 * (:1246-1253), and zero monetary fields. currencyId is NOT NULL in Prisma
 * and is derived from the parent move in createDefaults, never invented.
 */
const accountMoveLineDefaults = {
  displayType: 'product',
  sequence: 100,
  debit: 0,
  credit: 0,
  balance: 0,
  amountCurrency: 0,
};

/** Prisma NOT NULL columns on AccountMoveLine that commands may not clear. */
const accountMoveLineRequiredColumns = ['currencyId', 'displayType'] as const;

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * Rejects ambiguous amount combinations before SQL. Odoo's _inverse_debit /
 * _inverse_credit (account_move_line.py:1800-1810) clears the opposite side
 * when one is set; accepting both nonzero sides or a balance that disagrees
 * with debit - credit would be a silent guess.
 */
function validateLineCommandValues(
  data: Record<string, unknown>,
  _values: Record<string, unknown>,
  label: string,
): void {
  const hasBalance = 'balance' in data;
  const hasDebit = 'debit' in data;
  const hasCredit = 'credit' in data;
  const balance = numberOrZero(data.balance);
  const debit = numberOrZero(data.debit);
  const credit = numberOrZero(data.credit);
  if (hasDebit && hasCredit && debit !== 0 && credit !== 0) {
    throw new BadRequestException(
      `${label}: debit and credit cannot both be nonzero in one command`,
    );
  }
  if (hasBalance && (hasDebit || hasCredit) && Math.abs(balance - (debit - credit)) > 1e-9) {
    throw new BadRequestException(`${label}: balance disagrees with debit - credit`);
  }
}

interface MoveParentRow {
  readonly id: bigint;
  readonly date: Date;
  readonly journalId: bigint;
  readonly companyId: bigint | null;
  readonly currencyId: bigint;
  readonly invoiceDate: Date | null;
  readonly ref: string | null;
  readonly name: string | null;
  readonly state: string;
  readonly company: { readonly currencyId: bigint | null } | null;
}

interface MoveParentDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, unknown>;
  }): Promise<MoveParentRow | null>;
}

/**
 * Derives the stored line fields related/computed from the parent move
 * (account_move_line.py:48-98, 643-651): currency, journal, company,
 * company currency, date, invoice date, ref, name and parent state.
 * Throws 400 if the parent move row is missing or has no currency id.
 */
export async function accountMoveLineCreateDefaults(
  tx: WriteClient,
  parentId: bigint,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const delegate = tx.accountMove;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate accountMove is missing');
  }
  const move = await (delegate as MoveParentDelegate).findUnique({
    where: { id: parentId },
    select: {
      id: true,
      date: true,
      journalId: true,
      companyId: true,
      currencyId: true,
      invoiceDate: true,
      ref: true,
      name: true,
      state: true,
      company: { select: { currencyId: true } },
    },
  });
  if (move === null) {
    throw new BadRequestException(
      `account.move.line: parent account.move ${parentId} is not present in this database`,
    );
  }
  const out: Record<string, unknown> = {};
  if (!('currencyId' in values)) {
    if (move.currencyId === null || move.currencyId === undefined) {
      throw new BadRequestException(
        `account.move.line: parent account.move ${parentId} has no currency_id`,
      );
    }
    out.currencyId = move.currencyId;
  }
  if (!('date' in values)) out.date = move.date;
  if (!('journalId' in values)) out.journalId = move.journalId;
  if (!('companyId' in values)) out.companyId = move.companyId;
  if (!('companyCurrencyId' in values)) out.companyCurrencyId = move.company?.currencyId ?? null;
  if (!('moveName' in values)) out.moveName = move.name;
  if (!('parentState' in values)) out.parentState = move.state;
  if (!('invoiceDate' in values)) out.invoiceDate = move.invoiceDate;
  if (!('ref' in values)) out.ref = move.ref;
  return out;
}

/**
 * account.move.line as the comodel of account.move.line_ids. Odoo 20:
 * account_move.py:194, line_ids = fields.One2many('account.move.line',
 * 'move_id', string='Journal Items', copy=True), and
 * account_move_line.py:43-54, move_id required=True, ondelete="cascade".
 * Only the mapped scalar/many2one fields are writable by commands; there is no
 * direct generic write surface on account.move.line.
 */
export const accountMoveLineTarget: RelationTargetWrites = {
  prismaModel: 'accountMoveLine',
  fields: accountMoveLineFields,
  columns: accountMoveLineColumns,
  many2one: accountMoveLineMany2one,
  defaults: accountMoveLineDefaults,
  requiredColumns: accountMoveLineRequiredColumns,
  autoFilledFields: ['move_id', 'currency_id', 'display_type'],
  validateValues: validateLineCommandValues,
};
