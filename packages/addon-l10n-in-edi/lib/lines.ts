// Pure port of the e-invoice line details and line validation.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:496-562,
// odoo-old/addons/l10n_in_edi/models/account_move_line.py:8-58,
// odoo-old/addons/l10n_in/models/account_move_line.py:60-71 and
// odoo-old/addons/l10n_in/models/account_invoice.py:559-580
// (Odoo 20 @ 67611077d3ee).
import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { extractDigits, isServiceHsn, roundValue } from './rounding';
import { getTaxDetailsByLineCode, codeNumber } from './tax-details';
import { truncateCodePoints } from './text';
import type { EdiItem, EdiLine, EdiLineTaxDetails } from './types';

/** `account.move.line._l10n_in_is_global_discount` (account_move_line.py:8-10). */
export function isGlobalDiscount(line: {
  readonly taxIds: readonly number[];
  readonly priceSubtotal: number;
}): boolean {
  return line.taxIds.length === 0 && line.priceSubtotal < 0;
}

/**
 * `_l10n_in_check_invalid_hsn_code` (l10n_in account_move_line.py:60-71): the
 * HSN code must be 4, 6 or 8 digits after digit extraction. Odoo returns a
 * translated message (or False); the English source string is returned here,
 * or null when valid.
 */
export function checkInvalidHsnCode(line: {
  readonly hsnCode: string | null;
  readonly name: string | null;
  readonly productName: string | null;
}): string | null {
  const hsnCode = extractDigits(line.hsnCode);
  if (!hsnCode) return `HSN code is not set in product line ${line.name ?? ''}`;
  if (!/^(\d{4}|\d{6}|\d{8})$/.test(hsnCode)) {
    return `Invalid HSN Code (${hsnCode}) in product line ${line.productName || line.name || ''}`;
  }
  return null;
}

export interface LineDetailsInput {
  /** 1-based position in the item list. */
  readonly index: number;
  readonly line: EdiLine;
  /** `tax_details_per_record.get(line, {})` */
  readonly lineTaxDetails: EdiLineTaxDetails;
  /** `l10n_in_adjustment_type == 'price_adjustment'` */
  readonly isPriceAdjustment: boolean;
  /** `move.is_inbound()` */
  readonly isInbound: boolean;
}

/**
 * `_get_l10n_in_edi_line_details` (account_move.py:496-562): one ItemList
 * entry. The unit price is the tax-excluded company-currency price; when the
 * line is fully discounted or has zero quantity Odoo falls back to the
 * converted `price_unit`. A negative unit price with a negative quantity is
 * flipped to positive because the government API rejects negatives.
 */
export function getLineDetails(input: LineDetailsInput): EdiItem {
  const { line } = input;
  const sign = input.isInbound ? -1 : 1;
  const taxDetailsByCode = getTaxDetailsByLineCode(input.lineTaxDetails.taxDetails);
  let quantity = line.quantity;
  let unitPriceInInr: number;
  if (line.discount === 100.0 || floatIsZero(quantity, { precisionDigits: 3 })) {
    unitPriceInInr = line.priceUnitInCompanyCurrency ?? line.priceUnit;
  } else {
    unitPriceInInr = (sign * line.balance) / (1 - line.discount / 100) / quantity;
  }
  if (unitPriceInInr < 0 && quantity < 0) {
    unitPriceInInr = -unitPriceInInr;
    quantity = -quantity;
  }
  const unit = line.uomCode?.split('-')[0] || 'OTH';
  const item: EdiItem = {
    SlNo: String(input.index),
    IsServc: isServiceHsn(line.hsnCode) ? 'Y' : 'N',
    HsnCd: extractDigits(line.hsnCode),
    Qty: input.isPriceAdjustment ? 0.0 : roundValue(quantity, 3),
    Unit: unit,
    UnitPrice: input.isPriceAdjustment ? 0.0 : roundValue(unitPriceInInr, 3),
    TotAmt: roundValue(unitPriceInInr * quantity),
    Discount: roundValue(unitPriceInInr * quantity * (line.discount / 100)),
    AssAmt: roundValue(sign * line.balance),
    GstRt: roundValue(
      codeNumber(taxDetailsByCode, 'igst_rate') ||
        codeNumber(taxDetailsByCode, 'cgst_rate') + codeNumber(taxDetailsByCode, 'sgst_rate'),
      3,
    ),
    IgstAmt: roundValue(codeNumber(taxDetailsByCode, 'igst_amount')),
    CgstAmt: roundValue(codeNumber(taxDetailsByCode, 'cgst_amount')),
    SgstAmt: roundValue(codeNumber(taxDetailsByCode, 'sgst_amount')),
    CesRt: roundValue(codeNumber(taxDetailsByCode, 'cess_rate'), 3),
    CesAmt: roundValue(codeNumber(taxDetailsByCode, 'cess_amount')),
    CesNonAdvlAmt: roundValue(codeNumber(taxDetailsByCode, 'cess_non_advol_amount')),
    StateCesRt: roundValue(codeNumber(taxDetailsByCode, 'state_cess_rate_amount'), 3),
    StateCesAmt: roundValue(codeNumber(taxDetailsByCode, 'state_cess_amount')),
    StateCesNonAdvlAmt: roundValue(codeNumber(taxDetailsByCode, 'state_cess_non_advol_amount')),
    OthChrg: roundValue(codeNumber(taxDetailsByCode, 'other_amount')),
    TotItemVal: roundValue(sign * line.balance + input.lineTaxDetails.taxAmount),
  };
  if (line.label) item.PrdDesc = truncateCodePoints(line.label.replace(/\n/g, ' '), 300);
  return item;
}

/** One `account.move.line` as read by the e-invoice validation. */
export interface EdiValidationLine {
  /** `display_type` */
  readonly displayType: string;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
  /** `tax_ids.flatten_taxes_hierarchy().mapped('l10n_in_tax_type')` */
  readonly taxTypes: readonly string[];
  /** `discount` */
  readonly discount: number;
  /** `l10n_in_hsn_code` */
  readonly hsnCode: string | null;
  /** `name` */
  readonly name: string | null;
  /** `product_id.name` */
  readonly productName: string | null;
  /** `price_subtotal` */
  readonly priceSubtotal: number;
}

/** One entry of `_l10n_in_check_einvoice_validation` on lines. */
export interface LineValidationAlert {
  readonly code: 'invalid_hsn' | 'restrict_negative_discount_line' | 'tax_validation';
  readonly level: 'danger' | 'warning';
  readonly message: string;
  /** Indexes into the input array. */
  readonly lineIndexes: readonly number[];
}

const LINE_MESSAGES: Readonly<Record<LineValidationAlert['code'], string>> = {
  invalid_hsn:
    'Missing or invalid HSN/SAC code: Ensure that invoice lines contain 4, 6 or 8 digits',
  restrict_negative_discount_line: 'Negative discount is not allowed',
  tax_validation:
    "Set an appropriate GST tax on invoice lines (if it's zero rated or nil rated then apply it too)",
};

const GST_TAX_TYPES = new Set(['gst', 'nil_rated', 'exempt', 'non_gst']);

/**
 * `account.move.line._l10n_in_check_einvoice_validation`
 * (l10n_in_edi account_move_line.py:12-58): invalid HSN, negative discount and
 * a missing GST tax per product line, global-discount lines skipped. Odoo
 * returns an alert dict with an action on the grouped recordset; the port
 * returns the grouped line indexes and the same messages and levels.
 */
export function checkLineValidation(lines: readonly EdiValidationLine[]): LineValidationAlert[] {
  const grouped = new Map<string, { level: 'danger' | 'warning'; lineIndexes: number[] }>();
  lines.forEach((line, index) => {
    if (line.displayType !== 'product' || isGlobalDiscount(line)) return;
    const codes: LineValidationAlert['code'][] = [];
    if (checkInvalidHsnCode(line)) codes.push('invalid_hsn');
    if (line.discount < 0) codes.push('restrict_negative_discount_line');
    if (!line.taxTypes.some((taxType) => GST_TAX_TYPES.has(taxType))) codes.push('tax_validation');
    for (const code of codes) {
      const entry = grouped.get(code) ?? {
        level: code === 'invalid_hsn' ? 'danger' : 'warning',
        lineIndexes: [],
      };
      entry.lineIndexes.push(index);
      grouped.set(code, entry);
    }
  });
  return [...grouped.entries()].map(([code, entry]) => ({
    code: code as LineValidationAlert['code'],
    level: entry.level,
    message: LINE_MESSAGES[code as LineValidationAlert['code']],
    lineIndexes: entry.lineIndexes,
  }));
}
