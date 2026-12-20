/**
 * FEC row builders.
 *
 * Ported from addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py
 * (Odoo 20): the initial-balance rows (:161-180, :236-255) and the move-line
 * columns (:286-338). The SQL that produces the values stays with the ledger.
 */
import {
  fecBalanceAmounts,
  fecCurrencyAmount,
  fecLineAmounts,
  sanitizeFecAccountLabel,
  sanitizeFecField,
  sanitizeFecPartnerName,
} from './fec-format';

/** `TO_CHAR(date, 'YYYYMMDD')`. */
export function fecDate(date: string): string {
  return date.replace(/-/g, '');
}

export interface FecInitialAccountLineInput {
  readonly dateFrom: string;
  readonly accountCode: string;
  readonly accountName: string;
  readonly balance: number;
}

/** A non-partner initial-balance line (:161-180). */
export function fecInitialAccountLine(input: FecInitialAccountLineInput): readonly string[] {
  const date = input.dateFrom.replace(/-/g, '');
  const amounts = fecBalanceAmounts(input.balance);
  return [
    'OUV',
    'Balance initiale',
    `OUVERTURE/${input.dateFrom.slice(0, 4)}`,
    date,
    input.accountCode,
    sanitizeFecAccountLabel(input.accountName),
    '',
    '',
    '-',
    date,
    'Balance initiale',
    amounts.debit,
    amounts.credit,
    '',
    '',
    date,
    '',
    '',
  ];
}

export interface FecInitialPartnerLineInput extends FecInitialAccountLineInput {
  readonly partnerId: number;
  readonly partnerRef: string | null | undefined;
  readonly partnerName: string | null | undefined;
}

/** A receivable/payable initial-balance line, grouped by partner and account (:236-255). */
export function fecInitialPartnerLine(input: FecInitialPartnerLineInput): readonly string[] {
  const date = input.dateFrom.replace(/-/g, '');
  const amounts = fecBalanceAmounts(input.balance);
  return [
    'OUV',
    'Balance initiale',
    `OUVERTURE/${input.dateFrom.slice(0, 4)}`,
    date,
    input.accountCode,
    sanitizeFecPartnerName(input.accountName),
    input.partnerRef ? sanitizeFecPartnerName(input.partnerRef) : String(input.partnerId),
    sanitizeFecPartnerName(input.partnerName ?? ''),
    '-',
    date,
    'Balance initiale',
    amounts.debit,
    amounts.credit,
    '',
    '',
    date,
    '',
    '',
  ];
}

export interface FecMoveLineInput {
  readonly journalCode: string;
  readonly journalName: string;
  readonly moveName: string;
  /** YYYY-MM-DD. */
  readonly moveDate: string;
  readonly accountCode: string;
  readonly accountName: string;
  readonly accountType: string;
  readonly partnerId: number | null;
  readonly partnerRef: string | null | undefined;
  readonly partnerName: string | null | undefined;
  readonly moveRef: string | null | undefined;
  readonly invoiceDate: string | null | undefined;
  readonly lineName: string | null | undefined;
  readonly debit: number;
  readonly credit: number;
  readonly fullReconcileId: number | null;
  readonly fullReconcileCreateDate: string | null | undefined;
  readonly amountCurrency: number | null | undefined;
  readonly currencyName: string | null | undefined;
}

/**
 * The EcritureLib CASE (:310-328): the line label when it has non-blank
 * content, else partner/move text for receivable-payable accounts, else the
 * move reference or name; then `|` becomes `/` and tab/newline become spaces.
 */
export function fecEcritureLib(input: {
  readonly lineName: string | null | undefined;
  readonly accountType: string;
  readonly partnerName: string | null | undefined;
  readonly moveRef: string | null | undefined;
  readonly moveName: string;
}): string {
  const isPartnerAccount =
    input.accountType === 'asset_receivable' || input.accountType === 'liability_payable';
  const lineName = (input.lineName ?? '').replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '');
  let value: string;
  if (lineName !== '') {
    value = input.lineName ?? '';
  } else if (isPartnerAccount) {
    const parts = [input.partnerName || null, input.moveRef || input.moveName].filter(
      (part): part is string => part !== null,
    );
    value = parts.join(' - ');
  } else {
    value = input.moveRef || input.moveName;
  }
  return sanitizeFecField(value);
}

/** One FEC move line (:286-338), before the CRLF row encoding. */
export function fecMoveLine(input: FecMoveLineInput): readonly string[] {
  const isPartnerAccount =
    input.accountType === 'asset_receivable' || input.accountType === 'liability_payable';
  const amounts = fecLineAmounts(input.debit, input.credit);
  return [
    sanitizeFecField(input.journalCode),
    sanitizeFecField(input.journalName),
    sanitizeFecField(input.moveName),
    fecDate(input.moveDate),
    input.accountCode,
    sanitizeFecField(input.accountName),
    isPartnerAccount
      ? input.partnerRef
        ? sanitizeFecPartnerName(input.partnerRef)
        : input.partnerId === null
          ? ''
          : String(input.partnerId)
      : '',
    isPartnerAccount ? sanitizeFecField(input.partnerName ?? '') : '',
    input.moveRef ? sanitizeFecField(input.moveRef) : '-',
    fecDate(input.invoiceDate ?? input.moveDate),
    fecEcritureLib(input),
    amounts.debit,
    amounts.credit,
    input.fullReconcileId === null ? '' : String(input.fullReconcileId),
    input.fullReconcileId === null ? '' : fecDate(input.fullReconcileCreateDate ?? ''),
    fecDate(input.moveDate),
    fecCurrencyAmount(input.amountCurrency),
    input.currencyName ?? '',
  ];
}
