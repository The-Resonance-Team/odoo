import { BadRequestException } from '@nestjs/common';

import {
  accountMoveLineCreateDefaults,
  accountMoveLineTarget,
} from './web.writes.account-move-line';
import { resolveLineCommandAmounts } from './web.writes.account-move.line-amounts';
import {
  assertAccountMoveEditable,
  assertAccountMoveUnlinkable,
  guardAccountMoveLineCommand,
} from './web.writes.account-move.guards';
import { journalDerivedValues } from './web.writes.account-move.journal';
import { refreshAccountMoveLineRelated } from './web.writes.account-move.related';
import { syncAccountMoveAmounts } from './web.writes.account-move.totals';
import { isNoOpX2ManyCommands, parseX2ManyCommands } from './web.x2many';

import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';
import type { One2ManyWrites, RelationCommandOverrides } from './web.writes.relations';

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

/** Header and line command overrides of the same related field cannot both win. */
function assertNoHeaderLineConflicts(values: Record<string, unknown>): void {
  if (!('line_ids' in values)) return;
  const commands = parseX2ManyCommands(values.line_ids, 'account.move.line_ids');
  if (isNoOpX2ManyCommands(commands)) return;
  for (const field of ['date', 'ref'] as const) {
    if (!(field in values)) continue;
    const conflicts = commands.some(
      (command) =>
        (command.type === 'create' || command.type === 'update') && field in command.values,
    );
    if (conflicts) {
      throw new BadRequestException(
        `account.move: header ${field} conflicts with a line_ids command setting ${field}`,
      );
    }
  }
}

/** Refreshes stored related columns and totals after header or line changes. */
async function syncAccountMoveState(
  tx: WriteClient,
  moveIds: readonly bigint[],
  overrides?: RelationCommandOverrides,
): Promise<void> {
  await refreshAccountMoveLineRelated(tx, moveIds, overrides);
  await syncAccountMoveAmounts(tx, moveIds);
}

async function beforeAccountMoveWrite(
  tx: WriteClient,
  ids: readonly bigint[],
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  await assertAccountMoveEditable(tx, ids, Object.keys(values));
  assertNoHeaderLineConflicts(values);
  return 'journal_id' in values ? await journalDerivedValues(tx, values, 'write') : {};
}

/**
 * account.move (account/models/account_move.py) writes: header columns and the
 * line_ids one2many relation over AccountMoveLine.moveId (NOT NULL,
 * ondelete='cascade'), stored related-field refresh, amount intent and totals.
 * Posted/cancelled moves are immutable under ADR 0016.
 */
export const accountMoveWrites: ModelWrites = {
  prismaModel: 'accountMove',
  columns: accountMoveColumns,
  many2one: accountMoveMany2one,
  defaults: accountMoveDefaults,
  defaultValues: (tx, values, mode) => journalDerivedValues(tx, values, mode),
  derivedRequiredFields: true,
  validateValues: validateAccountMoveValues,
  beforeWrite: beforeAccountMoveWrite,
  beforeUnlink: assertAccountMoveUnlinkable,
  one2many: {
    line_ids: {
      comodel: 'accountMoveLine',
      inverseColumn: 'moveId',
      target: accountMoveLineTarget,
      onDeleteCascade: true,
      createDefaults: accountMoveLineCreateDefaults,
      guardCommand: guardAccountMoveLineCommand,
      resolveCommandData: resolveLineCommandAmounts,
      afterCommands: syncAccountMoveState,
    } satisfies One2ManyWrites,
  },
  afterCreate: (tx, id) => syncAccountMoveState(tx, [id]),
  afterWrite: (tx, ids) => syncAccountMoveState(tx, ids),
};
