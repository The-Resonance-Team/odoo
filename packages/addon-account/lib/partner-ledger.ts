// Partner ledger read aggregation over posted account.move.line records.
// Sources: odoo-old/addons/account/models/account_move_line.py
//   _order                    :32
//   _compute_cumulated_balance:975-1078
//   odoo-old/addons/account/views/account_move_views.xml:2056-2068
// The Partner Ledger report itself is an Enterprise account_reports feature
// and is not in the checkout; its opening-balance query is unknown. See
// docs/diff/account-ledger.md.

import type { OpaqueId } from '@odoo/pkg-tax';

import { compareCalendarDates, type CalendarDate } from './calendar-date';

/** One posted journal item, the stored account.move.line fields the ledger reads. */
export interface PartnerLedgerLine {
  /** `account.move.line` id; the last order key. */
  readonly id: OpaqueId;
  /** `partner_id`; a line may have no partner. */
  readonly partnerId: OpaqueId | null;
  /** `account_id`. */
  readonly accountId: OpaqueId;
  /** `date` (related `move_id.date`), a calendar day. */
  readonly date: CalendarDate;
  /** `move_name` (related `move_id.name`); the second order key. */
  readonly moveName: string;
  /** `debit` in company currency. */
  readonly debit: number;
  /** `credit` in company currency. */
  readonly credit: number;
  /** `balance` in company currency; Odoo stores `balance = debit - credit`. */
  readonly balance: number;
  /** `currency_id`; the ledger only carries it through, multi-currency display is out of scope. */
  readonly currencyId?: OpaqueId | null;
}

export interface PartnerLedgerRange {
  /** Inclusive start of the reported range; earlier lines form the opening balance. */
  readonly dateFrom?: CalendarDate | null;
  /** Inclusive end of the reported range; later lines are not reported. */
  readonly dateTo?: CalendarDate | null;
}

export interface PartnerLedgerInput extends PartnerLedgerRange {
  readonly lines: readonly PartnerLedgerLine[];
}

/** A line in report order with the balance accumulated from the opening balance. */
export interface PartnerLedgerEntry extends PartnerLedgerLine {
  readonly runningBalance: number;
}

/** Opening, in-range and closing figures of one grouping (or of the whole ledger). */
export interface LedgerTotal {
  /** Sum of the balances strictly before `dateFrom`. */
  readonly openingBalance: number;
  /** Sum of the in-range debits. */
  readonly debit: number;
  /** Sum of the in-range credits. */
  readonly credit: number;
  /** Sum of the in-range balances. */
  readonly balance: number;
  /** `openingBalance + balance`. */
  readonly closingBalance: number;
  /** Number of in-range lines. */
  readonly lineCount: number;
}

export interface PartnerLedgerPartnerTotal extends LedgerTotal {
  readonly partnerId: OpaqueId | null;
}

export interface PartnerLedgerAccountTotal extends LedgerTotal {
  readonly accountId: OpaqueId;
}

export interface PartnerLedger extends LedgerTotal {
  readonly lines: readonly PartnerLedgerEntry[];
  /** Sorted by partner id, a missing partner first. */
  readonly byPartner: readonly PartnerLedgerPartnerTotal[];
  /** Sorted by account id. */
  readonly byAccount: readonly PartnerLedgerAccountTotal[];
}

interface MutableTotal {
  openingBalance: number;
  debit: number;
  credit: number;
  balance: number;
  lineCount: number;
}

function emptyTotal(): MutableTotal {
  return { openingBalance: 0, debit: 0, credit: 0, balance: 0, lineCount: 0 };
}

function addToTotal(total: MutableTotal, line: PartnerLedgerLine, isOpening: boolean): void {
  if (isOpening) {
    total.openingBalance += line.balance;
    return;
  }
  total.debit += line.debit;
  total.credit += line.credit;
  total.balance += line.balance;
  total.lineCount += 1;
}

function finalizeTotal(total: MutableTotal): LedgerTotal {
  return {
    openingBalance: total.openingBalance,
    debit: total.debit,
    credit: total.credit,
    balance: total.balance,
    closingBalance: total.openingBalance + total.balance,
    lineCount: total.lineCount,
  };
}

/** Odoo ids are integers; numeric ids compare numerically, any other ids lexicographically. */
function compareIds(left: OpaqueId, right: OpaqueId): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  const leftText = String(left);
  const rightText = String(right);
  return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}

/** The ticket order: date, move name, line id, all ascending. */
function compareLedgerLines(left: PartnerLedgerLine, right: PartnerLedgerLine): number {
  const byDate = compareCalendarDates(left.date, right.date);
  if (byDate !== 0) return byDate;
  if (left.moveName !== right.moveName) return left.moveName < right.moveName ? -1 : 1;
  return compareIds(left.id, right.id);
}

function comparePartnerIds(left: OpaqueId | null, right: OpaqueId | null): number {
  if (left === null) return right === null ? 0 : -1;
  if (right === null) return 1;
  return compareIds(left, right);
}

/**
 * Aggregate posted move lines into a partner ledger: the opening balance
 * before the range, the in-range lines ordered by date, move name and id with
 * a running balance, and debit/credit/balance totals per partner and account.
 * The caller filters the lines (posted state, display types, partners,
 * reconciliation), like the Partner Ledger action's search defaults.
 */
export function computePartnerLedger(input: PartnerLedgerInput): PartnerLedger {
  const dateFrom = input.dateFrom ?? null;
  const dateTo = input.dateTo ?? null;
  if (dateFrom && dateTo && compareCalendarDates(dateFrom, dateTo) > 0) {
    throw new Error(`invalid partner ledger range: ${dateFrom} is after ${dateTo}`);
  }

  const ordered = input.lines
    .filter((line) => !dateTo || compareCalendarDates(line.date, dateTo) <= 0)
    .sort(compareLedgerLines);

  const partnerTotals = new Map<OpaqueId | null, MutableTotal>();
  const accountTotals = new Map<OpaqueId, MutableTotal>();
  const rangeLines: PartnerLedgerLine[] = [];
  let openingBalance = 0;

  for (const line of ordered) {
    const isOpening = dateFrom !== null && compareCalendarDates(line.date, dateFrom) < 0;
    if (isOpening) {
      openingBalance += line.balance;
    } else {
      rangeLines.push(line);
    }

    const partnerTotal = partnerTotals.get(line.partnerId) ?? emptyTotal();
    addToTotal(partnerTotal, line, isOpening);
    partnerTotals.set(line.partnerId, partnerTotal);

    const accountTotal = accountTotals.get(line.accountId) ?? emptyTotal();
    addToTotal(accountTotal, line, isOpening);
    accountTotals.set(line.accountId, accountTotal);
  }

  let runningBalance = openingBalance;
  const lines = rangeLines.map((line) => {
    runningBalance += line.balance;
    return { ...line, runningBalance };
  });

  const debit = rangeLines.reduce((sum, line) => sum + line.debit, 0);
  const credit = rangeLines.reduce((sum, line) => sum + line.credit, 0);
  const balance = rangeLines.reduce((sum, line) => sum + line.balance, 0);

  return {
    openingBalance,
    debit,
    credit,
    balance,
    closingBalance: openingBalance + balance,
    lineCount: rangeLines.length,
    lines,
    byPartner: [...partnerTotals.entries()]
      .sort(([left], [right]) => comparePartnerIds(left, right))
      .map(([partnerId, total]) => ({ partnerId, ...finalizeTotal(total) })),
    byAccount: [...accountTotals.entries()]
      .sort(([left], [right]) => compareIds(left, right))
      .map(([accountId, total]) => ({ accountId, ...finalizeTotal(total) })),
  };
}
