/**
 * Spanish invoice-type classification, ported from Odoo 20's l10n_es
 * account.move extension. The records, computes and stored fields stay in the
 * database layer; this module decides the value from plain inputs.
 */
import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import { EU_COUNTRY_CODES } from './partner';

/** The invoice/refund type codes of the Spanish EDI exports. */
export type EsInvoiceType =
  | 'F1'
  | 'F2'
  | 'F4'
  | 'F5'
  | 'F6'
  | 'LC'
  | 'R1'
  | 'R2'
  | 'R3'
  | 'R4'
  | 'R5';

/** Odoo's move_type values that matter to the classification. */
export type EsMoveType =
  | 'out_invoice'
  | 'in_invoice'
  | 'out_refund'
  | 'in_refund'
  | 'out_receipt'
  | 'in_receipt'
  | (string & {});

/**
 * `INVOICE_TYPES_BY_USE` (l10n_es/models/account_move.py:4-8): the types the
 * dynamic selection offers per document use.
 */
export const INVOICE_TYPES_BY_USE: Readonly<
  Record<'sale' | 'purchase' | 'credit_note', readonly EsInvoiceType[]>
> = {
  sale: ['F1', 'F2', 'F4'],
  purchase: ['F1', 'F2', 'F4', 'F5', 'F6', 'LC'],
  credit_note: ['R1', 'R2', 'R3', 'R4', 'R5'],
};

/**
 * `_compute_l10n_es_invoice_type_available` (account_move.py:46-57): the
 * available codes for a move type, as the Char field joins them. The other
 * move types get the empty string.
 */
export function availableInvoiceTypes(moveType: EsMoveType): readonly EsInvoiceType[] {
  if (moveType === 'out_invoice') return INVOICE_TYPES_BY_USE.sale;
  if (moveType === 'in_invoice') return INVOICE_TYPES_BY_USE.purchase;
  if (moveType === 'out_refund' || moveType === 'in_refund')
    return INVOICE_TYPES_BY_USE.credit_note;
  return [];
}

/**
 * `_l10n_es_refund_reason_selection` (account_move.py:168-177): the Article 80
 * reasons carried by the R1-R5 codes. The English source strings are kept;
 * translations are not ported.
 */
export function refundReasonSelection(): readonly (readonly [EsInvoiceType, string])[] {
  return [
    ['R1', 'R1: Art. 80.1, 80.2, 80.6 and rights founded error'],
    ['R2', 'R2: Art. 80.3'],
    ['R3', 'R3: Art. 80.4'],
    ['R4', 'R4: Art. 80 - other'],
    ['R5', 'R5: Corrective invoice for simplified invoices'],
  ];
}

/**
 * `l10n_es_invoice_type_selection` (account_move.py:179-189): the F/LC labels
 * plus the refund reasons, sorted by code (Python sorts the tuples by their
 * first element, which is unique).
 */
export function invoiceTypeSelection(): readonly (readonly [EsInvoiceType, string])[] {
  const labels: (readonly [EsInvoiceType, string])[] = [
    ['F1', 'F1 Invoice'],
    ['F2', 'F2 Simplified Invoice'],
    ['F4', 'F4 Summary of Invoices'],
    ['F5', 'F5 Importations (DUA)'],
    ['F6', 'F6 Accounting Vouchers'],
    ['LC', 'LC Customs'],
  ];
  return [...labels, ...refundReasonSelection()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** True for the simplified types F2 and R5. */
export function isSimplifiedInvoiceType(type: EsInvoiceType | false): boolean {
  return type === 'F2' || type === 'R5';
}

/**
 * `_reverse_moves` (account_move.py:207-215): the default type of a reversal
 * is R5 for a simplified source and R4 otherwise. Odoo writes it with
 * `setdefault`, so a caller-provided value wins; this function is only the
 * default.
 */
export function reverseInvoiceType(sourceType: EsInvoiceType | false): 'R4' | 'R5' {
  return isSimplifiedInvoiceType(sourceType) ? 'R5' : 'R4';
}

/**
 * `_l10n_es_is_dua` (account_move.py:191-194): a DUA import is detected on the
 * flattened tax hierarchy by a tax of type `dua`.
 */
export function isDua(flattenedTaxTypes: readonly (string | null)[]): boolean {
  return flattenedTaxTypes.includes('dua');
}

/**
 * Everything `_compute_l10n_es_invoice_type` (account_move.py:58-129) reads
 * from the move. `companyFiscalCountryCode` is Odoo's `move.country_code`
 * (related to the company's fiscal country, account/models/account_move.py:338).
 * `lineTaxTypes` are the invoice-line tax ids before flattening (the REAGYP
 * check at :109) and `flattenedTaxTypes` the flattened hierarchy (the DUA
 * check at :191-194).
 */
export interface EsInvoiceTypeInput {
  readonly moveType: EsMoveType;
  readonly state: string;
  readonly currentInvoiceType: EsInvoiceType | false;
  readonly companyFiscalCountryCode: string | null;
  /** `partner_id == l10n_es.partner_simplified`. */
  readonly partnerIsSimplified: boolean;
  readonly commercialPartnerCountryCode: string | null;
  readonly commercialPartnerHasIdentification: boolean;
  /** price_total of the product display lines, summed. */
  readonly productLinePriceTotals: readonly number[];
  readonly simplifiedInvoiceLimit: number;
  /** `currency.rounding` of the move currency (or the company's). */
  readonly currencyRounding: number;
  readonly lineTaxTypes: readonly (string | null)[];
  readonly flattenedTaxTypes: readonly (string | null)[];
}

/**
 * `_compute_l10n_es_invoice_type` (l10n_es/models/account_move.py:58-129).
 * A posted move keeps its type. Only Spanish companies classify. Sale
 * invoices/refunds of EU partners switch to the simplified type when the
 * partner has no identification and the product total is under the legal
 * limit, and back to the regular type when it has one and is over it.
 * Purchase invoices derive F6/F5 from REAGYP/DUA taxes, receipts are always
 * F2, and anything else has no type.
 */
export function computeInvoiceType(input: EsInvoiceTypeInput): EsInvoiceType | false {
  if (input.state === 'posted' && input.currentInvoiceType) {
    return input.currentInvoiceType;
  }
  if (input.companyFiscalCountryCode !== 'ES') return false;

  const moveType = input.moveType;
  const isEuPartner =
    input.commercialPartnerCountryCode !== null &&
    EU_COUNTRY_CODES.has(input.commercialPartnerCountryCode);
  const hasIdentification = input.commercialPartnerHasIdentification;

  let explicitSimplified = input.partnerIsSimplified;
  let explicitRegular = false;
  if ((moveType === 'out_invoice' || moveType === 'out_refund') && isEuPartner) {
    const totalAmount = input.productLinePriceTotals.reduce((sum, amount) => sum + amount, 0);
    const underLimit =
      compareCurrencyAmounts(totalAmount, input.simplifiedInvoiceLimit, input.currencyRounding) <=
      0;
    explicitSimplified = explicitSimplified || (!hasIdentification && underLimit);
    explicitRegular = hasIdentification && !underLimit;
  }

  let type: EsInvoiceType | false = input.currentInvoiceType;
  if (moveType === 'out_invoice' || moveType === 'in_invoice') {
    if (explicitSimplified) {
      type = 'F2';
    } else if (explicitRegular && (type === false || type === 'F2')) {
      type = 'F1';
    } else if (moveType === 'out_invoice' && !type) {
      type = isEuPartner && !hasIdentification ? 'F2' : 'F1';
    } else if (moveType === 'in_invoice' && !type) {
      type = 'F1';
    }
    if (moveType === 'in_invoice' && (type === false || type === 'F1')) {
      if (input.lineTaxTypes.includes('sujeto_agricultura')) {
        type = 'F6';
      } else if (isDua(input.flattenedTaxTypes)) {
        type = 'F5';
      }
    }
  } else if (moveType === 'out_refund' || moveType === 'in_refund') {
    if (explicitSimplified) {
      type = 'R5';
    } else if (explicitRegular && (type === false || type === 'R5')) {
      type = 'R4';
    } else if (moveType === 'out_refund' && !type) {
      type = isEuPartner && !hasIdentification ? 'R5' : 'R4';
    } else if (moveType === 'in_refund' && !type) {
      type = 'R4';
    }
  } else if (moveType === 'out_receipt' || moveType === 'in_receipt') {
    type = 'F2';
  } else {
    type = false;
  }
  return type;
}
