// Pure port of the FA(3) payload values of Odoo 20's l10n_pl_edi.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi/models/account_move.py:137-297
//     _l10n_pl_edi_get_xml_values
//   odoo-old/addons/l10n_pl_edi/data/fa3_template.xml:35-101, 232-281
//     (the values the QWeb template consumes)
import { floatRepr } from '@odoo/pkg-tax';

import { type KsefInvoiceType, ksefInvoiceType } from './invoice-type';
import {
  buildTaxSummary,
  normalizeTagName,
  p12TaxCode,
  type TaggedMoveLine,
  type TaxGroupSummary,
  type TaxSummaryValue,
} from './tax-tags';
import { vatCountryCode, vatNumber } from './vat';

/** One account.move.line of the invoice, with the fields the FA(3) values read. */
export interface Fa3InvoiceLineInput extends TaggedMoveLine {
  readonly id: number;
  readonly label: string;
  readonly uomName: string | null;
  readonly quantity: number;
  readonly priceUnit: number;
  /** res.currency.rounding of the line currency. */
  readonly currencyRounding: number;
  /** account.move.line._get_downpayment_lines() is non-empty. */
  readonly isDownpayment?: boolean;
}

/** The invoice data _l10n_pl_edi_get_xml_values reads from the record. */
export interface Fa3InvoiceInput {
  readonly id: number;
  readonly moveType: string;
  readonly ref: string | null;
  /** P_1, ISO date. */
  readonly invoiceDate: string;
  readonly reversedEntry?: {
    readonly name: string;
    readonly invoiceDate: string;
    readonly ksefNumber: string | null;
  } | null;
  readonly reversedEntryType?: KsefInvoiceType | null;
  /** invoice_line_ids. */
  readonly invoiceLines: readonly Fa3InvoiceLineInput[];
  /** line_ids, for the tag amount helpers. */
  readonly moveLines: readonly TaggedMoveLine[];
  readonly taxGroupsBySubtotal: Readonly<Record<string, readonly TaxGroupSummary[]>>;
  readonly relatedInvoices?: readonly string[];
}

/** One FaWiersz value (template:266-282). */
export interface Fa3InvoiceLineValue {
  readonly NrWierszaFa: number;
  readonly UU_ID: string;
  readonly P_7: string;
  readonly P_8A: string;
  readonly P_8B: number;
  readonly P_9A: string;
  readonly P_11: string;
  readonly P_12: string;
}

/** The DaneFaKorygowanej values (template:244-253). */
export interface Fa3CorrectionInfo {
  readonly PrzyczynaKorekty: string;
  readonly TypKorekty: string;
  readonly NrFaKorygowanej: string;
  readonly DataWystFaKorygowanej: string;
  readonly NrKSeFFaKorygowanej: string | null;
}

/** The dictionary _l10n_pl_edi_get_xml_values returns for the QWeb template. */
export interface Fa3XmlValues {
  readonly invoice_type: KsefInvoiceType;
  readonly invoice_lines: readonly Fa3InvoiceLineValue[];
  readonly tax_summary_vals: Readonly<Record<string, TaxSummaryValue>>;
  /** Odoo uses {} when the invoice is not a correction. */
  readonly correction_info: Fa3CorrectionInfo | Readonly<Record<string, never>>;
  readonly related_invoices: readonly string[];
  readonly special_transactions: readonly string[];
  readonly triangular_transaction: '1' | '2';
  readonly prefiks_podatnika: boolean;
  readonly reverse_charge: boolean;
}

/** The special-transaction tag set (account_move.py:285). */
export const SPECIAL_TRANSACTION_TAGS = [
  'OSS_Base',
  'OSS_Tax',
  'Triangular Sale',
  'K_21',
  'K_12',
] as const;

function tagNameSet(tagNames: readonly string[]): Set<string> {
  return new Set(tagNames.map(normalizeTagName).filter((name) => name.length > 0));
}

/**
 * invoice_lines_vals (account_move.py:224-247): one FaWiersz per invoice line
 * that has at least one tag, numbered by its position among all invoice lines
 * (skipped lines leave a gap). Corrections negate quantity and net amount but
 * keep the unit price positive.
 */
export function buildInvoiceLineValues(
  lines: readonly Fa3InvoiceLineInput[],
  invoiceType: KsefInvoiceType,
): Fa3InvoiceLineValue[] {
  const sign = invoiceType.includes('KOR') ? -1 : 1;
  const values: Fa3InvoiceLineValue[] = [];
  lines.forEach((line, index) => {
    const tags = tagNameSet(line.tagNames);
    if (tags.size === 0) {
      return;
    }
    values.push({
      NrWierszaFa: index + 1,
      UU_ID: `odoo-line-${line.id}`,
      P_7: line.label,
      P_8A: line.uomName || 'szt.',
      P_8B: line.quantity * sign,
      P_9A: floatRepr(line.priceUnit, 8),
      P_11: floatRepr(line.priceSubtotal * sign, 2),
      P_12: p12TaxCode(tags),
    });
  });
  return values;
}

/**
 * correction_info (account_move.py:260-274): only for KOR types. The origin
 * invoice supplies the corrected number, date and KSeF id; without one Odoo
 * writes 'BRAK' and the current invoice date.
 */
export function buildCorrectionInfo(input: {
  readonly invoiceType: KsefInvoiceType;
  readonly ref: string | null;
  readonly invoiceDate: string;
  readonly origin?: {
    readonly name: string;
    readonly invoiceDate: string;
    readonly ksefNumber: string | null;
  } | null;
}): Fa3CorrectionInfo | null {
  if (!input.invoiceType.includes('KOR')) {
    return null;
  }
  const origin = input.origin;
  return {
    PrzyczynaKorekty: input.ref || 'Korekta',
    TypKorekty: '1',
    NrFaKorygowanej: origin ? origin.name : 'BRAK',
    DataWystFaKorygowanej: origin ? origin.invoiceDate : input.invoiceDate,
    NrKSeFFaKorygowanej: origin ? origin.ksefNumber : null,
  };
}

/**
 * The computed entries of _l10n_pl_edi_get_xml_values (account_move.py:224-297):
 * invoice type, line values, tax summary, correction info and the transaction
 * flags. The record fields (invoice, seller, buyer, addresses, current time)
 * and the QWeb rendering stay with the caller.
 */
export function buildKsefXmlValues(input: Fa3InvoiceInput): Fa3XmlValues {
  const invoiceType = ksefInvoiceType({
    moveType: input.moveType,
    reversedEntryType: input.reversedEntryType,
    invoiceLines: input.invoiceLines.map((line) => ({
      isDownpayment: line.isDownpayment ?? false,
      priceSubtotal: line.priceSubtotal,
      currencyRounding: line.currencyRounding,
    })),
  });
  const invoiceLines = buildInvoiceLineValues(input.invoiceLines, invoiceType);
  const invoiceTagNames = new Set<string>();
  for (const line of input.invoiceLines) {
    for (const tag of tagNameSet(line.tagNames)) {
      invoiceTagNames.add(tag);
    }
  }
  const correctionInfo = buildCorrectionInfo({
    invoiceType,
    ref: input.ref,
    invoiceDate: input.invoiceDate,
    origin: input.reversedEntry,
  });
  return {
    invoice_type: invoiceType,
    invoice_lines: invoiceLines,
    tax_summary_vals: buildTaxSummary(input.taxGroupsBySubtotal),
    correction_info: correctionInfo ?? {},
    related_invoices: input.relatedInvoices ?? [],
    special_transactions: SPECIAL_TRANSACTION_TAGS.filter((tag) => invoiceTagNames.has(tag)),
    triangular_transaction: invoiceTagNames.has('Triangular Sale') ? '1' : '2',
    prefiks_podatnika: ['K_21', 'K_12', 'Triangular Sale'].some((tag) => invoiceTagNames.has(tag)),
    reverse_charge: invoiceLines.some((line) => line.P_12 === 'np II' || line.P_12 === 'oo'),
  };
}

/** The buyer identifier branch of Podmiot2/DaneIdentyfikacyjne (template:68-85). */
export type BuyerIdentification =
  | { readonly kind: 'nip'; readonly nip: string }
  | { readonly kind: 'kodUe'; readonly kodUe: string; readonly nrVatUe: string }
  | { readonly kind: 'kodKraju'; readonly kodKraju: string; readonly nrId: string }
  | { readonly kind: 'brakId' };

/**
 * Buyer identification (fa3_template.xml:68-85): a Polish buyer (VAT prefix or
 * country) gets NIP; an EU-special transaction gets KodUE/NrVatUE; any other
 * foreign buyer gets KodKraju/NrID; no VAT at all emits BrakID.
 */
export function buyerIdentification(input: {
  readonly vat: string | null;
  readonly countryCode: string | null;
  readonly specialTransactions: boolean;
}): BuyerIdentification {
  if (!input.vat) {
    return { kind: 'brakId' };
  }
  const country = vatCountryCode(input.vat) ?? input.countryCode ?? '';
  const number = vatNumber(input.vat);
  if (country === 'PL') {
    return { kind: 'nip', nip: number };
  }
  if (input.specialTransactions) {
    return { kind: 'kodUe', kodUe: country, nrVatUe: number };
  }
  return { kind: 'kodKraju', kodKraju: country, nrId: number };
}

/**
 * KursWalutyZ (fa3_template.xml:189): for ZAL/KOR_ZAL in a foreign currency,
 * the inverse of invoice_currency_rate at five decimals; otherwise nothing.
 */
export function advanceExchangeRate(input: {
  readonly currencyName: string;
  readonly invoiceType: KsefInvoiceType;
  readonly invoiceCurrencyRate: number | null;
}): string | null {
  if (input.currencyName === 'PLN' || !['ZAL', 'KOR_ZAL'].includes(input.invoiceType)) {
    return null;
  }
  return floatRepr(1 / (input.invoiceCurrencyRate || 1), 5);
}

/** P_6 (fa3_template.xml:133): the delivery date only when it differs from P_1. */
export function deliveryDateTag(
  deliveryDate: string | null | undefined,
  invoiceDate: string | null | undefined,
): string | null {
  return deliveryDate && deliveryDate !== invoiceDate ? deliveryDate : null;
}
