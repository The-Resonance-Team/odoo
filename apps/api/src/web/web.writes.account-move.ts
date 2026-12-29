import { BadRequestException } from '@nestjs/common';

import {
  accountMoveLineCreateDefaults,
  accountMoveLineTarget,
} from './web.writes.account-move-line';
import { syncAccountMoveAmounts } from './web.writes.account-move.totals';

import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';
import type { One2ManyWrites } from './web.writes.relations';

/**
 * Odoo 20 account.move field metadata (addons/account/models/account_move.py)
 * for the fields exposed by the read descriptor, plus line_ids. Computed
 * stored totals and state are readonly; the four required fields come from
 * the client because their Odoo defaults are either computed from other
 * records or depend on session/date context that is not served here.
 */
export const accountMoveFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Number' },
  display_name: { type: 'char', string: 'Display Name' },
  ref: { type: 'char', string: 'Reference' },
  date: { type: 'date', string: 'Date', required: true },
  invoice_date: { type: 'date', string: 'Invoice/Bill Date' },
  invoice_date_due: { type: 'date', string: 'Due Date' },
  state: {
    type: 'selection',
    string: 'Status',
    readonly: true,
    selection: [
      ['draft', 'Draft'],
      ['posted', 'Posted'],
      ['cancel', 'Cancelled'],
    ],
  },
  move_type: {
    type: 'selection',
    string: 'Type',
    required: true,
    selection: [
      ['entry', 'Journal Entry'],
      ['out_invoice', 'Customer Invoice'],
      ['out_refund', 'Customer Credit Note'],
      ['in_invoice', 'Vendor Bill'],
      ['in_refund', 'Vendor Credit Note'],
      ['out_receipt', 'Sales Receipt'],
      ['in_receipt', 'Purchase Receipt'],
    ],
  },
  payment_state: {
    type: 'selection',
    string: 'Payment Status',
    selection: [
      ['not_paid', 'Not Paid'],
      ['in_payment', 'In Payment'],
      ['paid', 'Paid'],
      ['partial', 'Partially Paid'],
      ['reversed', 'Reversed'],
      ['blocked', 'Blocked'],
      ['invoicing_legacy', 'Invoicing App Legacy'],
    ],
  },
  journal_id: {
    type: 'many2one',
    string: 'Journal',
    relation: 'account.journal',
    required: true,
  },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
  partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner' },
  commercial_partner_id: {
    type: 'many2one',
    string: 'Commercial Entity',
    relation: 'res.partner',
  },
  currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
  invoice_payment_term_id: {
    type: 'many2one',
    string: 'Payment Terms',
    relation: 'account.payment.term',
  },
  invoice_user_id: { type: 'many2one', string: 'Salesperson', relation: 'res.users' },
  amount_untaxed: { type: 'monetary', string: 'Untaxed Amount', readonly: true },
  amount_tax: { type: 'monetary', string: 'Tax', readonly: true },
  amount_total: { type: 'monetary', string: 'Total', readonly: true },
  amount_residual: { type: 'monetary', string: 'Amount Due' },
  line_ids: { type: 'one2many', string: 'Journal Items', relation: 'account.move.line' },
};

const accountMoveColumns = {
  name: 'name',
  ref: 'ref',
  date: 'date',
  move_type: 'moveType',
  invoice_date: 'invoiceDate',
  invoice_date_due: 'invoiceDateDue',
  state: 'state',
};

const accountMoveMany2one = {
  journal_id: 'journalId',
  company_id: 'companyId',
  partner_id: 'partnerId',
  commercial_partner_id: 'commercialPartnerId',
  currency_id: 'currencyId',
  invoice_payment_term_id: 'invoicePaymentTermId',
  invoice_user_id: 'invoiceUserId',
};

/**
 * Odoo 20 defaults for NOT NULL structural columns: state ('draft',
 * account_move.py:138-148), auto_post ('no', :296-307) and review_state
 * ('no_review', :319-325). Posting, automatic posting and review workflows
 * are intentionally not served; auto_post and review_state are not exposed as
 * writable fields. move_type, journal_id, date and currency_id are required
 * from the client to avoid inventing ids or a session-dependent date.
 */
const accountMoveDefaults = {
  state: 'draft',
  autoPost: 'no',
  reviewState: 'no_review',
};

/** Required NOT NULL columns may not be cleared on write; state is readonly. */
function validateAccountMoveValues(values: Record<string, unknown>): void {
  if ('state' in values) {
    throw new BadRequestException(
      'account.move.state is read-only; posting and state transitions are not served',
    );
  }
  for (const name of ['journal_id', 'currency_id', 'date', 'move_type'] as const) {
    if (
      name in values &&
      (values[name] === false || values[name] === null || values[name] === undefined)
    ) {
      throw new BadRequestException(`account.move.${name} is required`);
    }
  }
}

interface JournalRow {
  readonly id: bigint;
  readonly companyId: bigint;
  readonly currencyId: bigint | null;
  readonly company: { readonly currencyId: bigint | null } | null;
}

interface JournalDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, unknown>;
  }): Promise<JournalRow | null>;
}

function idOf(value: unknown): bigint | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  return null;
}

/**
 * Derives company_id and currency_id from the stored account.journal row only
 * (account_move.py:934-943 _compute_company_id, :1154-1164
 * _compute_currency_id: journal currency or journal company currency).
 * Never invents an id: create fails 400 when the journal or the currency is
 * absent, and default_get tolerates missing references.
 */
export async function accountMoveDefaultValues(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get',
): Promise<Record<string, unknown>> {
  const journalId = idOf(values.journal_id);
  if (journalId === null) return {};
  const delegate = tx.accountJournal;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate accountJournal is missing');
  }
  const journal = await (delegate as JournalDelegate).findUnique({
    where: { id: journalId },
    select: {
      id: true,
      companyId: true,
      currencyId: true,
      company: { select: { currencyId: true } },
    },
  });
  if (journal === null) {
    if (mode === 'create') {
      throw new BadRequestException(
        `account.move.journal_id: journal ${journalId} is not present in this database`,
      );
    }
    return {};
  }
  const derived: Record<string, unknown> = {};
  if (values.company_id === undefined) derived.companyId = journal.companyId;
  if (values.currency_id === undefined) {
    const currencyId = journal.currencyId ?? journal.company?.currencyId ?? null;
    if (currencyId === null && mode === 'create') {
      throw new BadRequestException(
        `account.move.currency_id: journal ${journalId} has no journal or company currency`,
      );
    }
    if (currencyId !== null) derived.currencyId = currencyId;
  }
  return derived;
}

/**
 * account.move (account/models/account_move.py) writes: header columns and the
 * line_ids one2many relation over AccountMoveLine.moveId (NOT NULL,
 * ondelete='cascade'), plus stored line/header amount recomputation.
 */
export const accountMoveWrites: ModelWrites = {
  prismaModel: 'accountMove',
  columns: accountMoveColumns,
  many2one: accountMoveMany2one,
  defaults: accountMoveDefaults,
  defaultValues: accountMoveDefaultValues,
  derivedRequiredFields: true,
  validateValues: validateAccountMoveValues,
  one2many: {
    line_ids: {
      comodel: 'accountMoveLine',
      inverseColumn: 'moveId',
      target: accountMoveLineTarget,
      onDeleteCascade: true,
      createDefaults: accountMoveLineCreateDefaults,
      afterCommands: syncAccountMoveAmounts,
    } satisfies One2ManyWrites,
  },
  afterCreate: (tx, id) => syncAccountMoveAmounts(tx, [id]),
  afterWrite: syncAccountMoveAmounts,
};
