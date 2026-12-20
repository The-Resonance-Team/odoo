// Bulgarian account.move overrides of the taxable supply date.
// Source: odoo-old/addons/l10n_bg/models/account_move.py:8-27, overriding
// odoo-old/addons/account/models/account_move.py:
//   _compute_show_taxable_supply_date           :1145-1147 (base)
//   _compute_taxable_supply_date_placeholder    :1149-1151 (base)
//   _get_accounting_date_source                :901-903 (base)
//   _get_invoice_currency_rate_date            :1164-1166 (base)
//   _get_default_currency_rate_date            :1168-1170 (base)
// The date arithmetic below is @odoo/addon-account's port; this module only
// supplies the BG source-date decisions and composes them with it.

import {
  computeMoveDate,
  getAccountingDate,
  getViolatedLockDates,
  type CalendarDate,
  type CompanyLockDates,
  type LockDateViolation,
  type MoveDateInput,
} from '@odoo/addon-account';

/** country_code is company_id.account_fiscal_country_id.code (account_move.py:338). */
export interface BgMoveContext {
  readonly countryCode: string | null;
  readonly taxableSupplyDate: CalendarDate | null;
}

export interface BgAccountingDateSourceInput extends BgMoveContext {
  readonly invoiceDate?: CalendarDate | null;
  readonly date?: CalendarDate | null;
}

/**
 * _get_accounting_date_source (l10n_bg account_move.py:20-21): for a BG
 * company with a taxable supply date that date wins; otherwise the base
 * invoice_date or date. Python's `or` also skips an empty date, kept here.
 */
export function bgAccountingDateSource(input: BgAccountingDateSourceInput): CalendarDate | null {
  const own =
    input.countryCode === 'BG' && input.taxableSupplyDate ? input.taxableSupplyDate : null;
  return own || input.invoiceDate || input.date || null;
}

export interface BgTaxableSupplyDateVisibility extends BgMoveContext {
  readonly moveType: string;
  readonly state: string;
}

/**
 * _compute_show_taxable_supply_date (l10n_bg account_move.py:8-12): the base
 * compute sets False for every move, then the BG filter sets True for a BG
 * move that is not an entry and is either draft or has a taxable supply date.
 */
export function showBgTaxableSupplyDate(input: BgTaxableSupplyDateVisibility): boolean {
  return (
    input.countryCode === 'BG' &&
    input.moveType !== 'entry' &&
    (input.state === 'draft' || Boolean(input.taxableSupplyDate))
  );
}

/** The English source of the placeholder; the bg.po translation is not ported. */
export const BG_TAXABLE_SUPPLY_DATE_PLACEHOLDER = 'Invoice Date';

/**
 * _compute_taxable_supply_date_placeholder (l10n_bg account_move.py:14-18):
 * the base compute leaves '', and a BG company sets "Invoice Date".
 */
export function bgTaxableSupplyDatePlaceholder(countryCode: string | null): string {
  return countryCode === 'BG' ? BG_TAXABLE_SUPPLY_DATE_PLACEHOLDER : '';
}

export interface BgCurrencyRateDateInput extends BgMoveContext {
  readonly invoiceDate: CalendarDate | null;
  readonly today: CalendarDate;
}

/**
 * _get_invoice_currency_rate_date (l10n_bg account_move.py:23-24): the
 * taxable supply date for BG, else invoice_date or today (account_move.py:
 * 1164-1166).
 */
export function bgInvoiceCurrencyRateDate(input: BgCurrencyRateDateInput): CalendarDate {
  return (
    (input.countryCode === 'BG' && input.taxableSupplyDate) || input.invoiceDate || input.today
  );
}

export interface BgDefaultCurrencyRateDateInput extends BgMoveContext {
  readonly invoiceDate: CalendarDate | null;
  /** create_date.date(): the calendar day of the move's creation datetime. */
  readonly createDate: CalendarDate;
}

/**
 * _get_default_currency_rate_date (l10n_bg account_move.py:26-27): the
 * taxable supply date for BG, else invoice_date or create_date.date
 * (account_move.py:1168-1170).
 */
export function bgDefaultCurrencyRateDate(input: BgDefaultCurrencyRateDateInput): CalendarDate {
  return (
    (input.countryCode === 'BG' && input.taxableSupplyDate) || input.invoiceDate || input.createDate
  );
}

export interface BgMoveDateInput extends MoveDateInput, BgMoveContext {}

/**
 * _compute_date (account_move.py:905-921) for a BG move: the base compute
 * with the BG accounting-date source (l10n_bg account_move.py:20-21) in place
 * of invoice_date. Sale documents keep the source unless a lock date is
 * violated; other invoices run it through _get_accounting_date.
 */
export function computeBgMoveDate(input: BgMoveDateInput): CalendarDate {
  return computeMoveDate({ ...input, invoiceDate: bgAccountingDateSource(input) });
}

export interface BgPostingDateInput extends BgMoveDateInput {
  /** move.date at posting time (the value computeBgMoveDate returned). */
  readonly currentDate: CalendarDate;
}

export interface BgPostingDateResult {
  /** move.date after action_post's lock-date adjustment. */
  readonly date: CalendarDate;
  readonly lockDates: readonly LockDateViolation[];
  /** Whether move.tax_lock_date_message was set before posting. */
  readonly lockDateMessage: boolean;
}

/**
 * The date part of action_post (account_move.py:6362-6368) for a BG move:
 * violated lock dates at move.date re-date the move through
 * _get_accounting_date on the BG source. The message text itself
 * (_get_lock_date_message, account_move.py:7605-7622) is base account
 * formatting and not ported; only its presence is reported.
 */
export function computeBgPostingDate(input: BgPostingDateInput): BgPostingDateResult {
  const lockDates = getViolatedLockDates({
    accountingDate: input.currentDate,
    hasTax: input.hasTax,
    journalType: input.journalType,
    lockDates: input.lockDates,
  });
  if (lockDates.length === 0) {
    return { date: input.currentDate, lockDates, lockDateMessage: false };
  }
  const date = getAccountingDate({
    invoiceDate: bgAccountingDateSource(input) ?? input.currentDate,
    hasTax: input.hasTax,
    today: input.today,
    moveType: input.moveType,
    journalType: input.journalType,
    highestName: input.highestName,
    relaxedLastSequence: input.relaxedLastSequence,
    lockDates: input.lockDates,
    violatedLockDates: lockDates,
  });
  return { date, lockDates, lockDateMessage: true };
}

export type { CalendarDate, CompanyLockDates, LockDateViolation };
