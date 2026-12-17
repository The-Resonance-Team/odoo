// Pure ports of the UBL/CII import-line helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   SUPPORTED_FILE_TYPES                          :140-147
//   _import_fix_line_price_unit_quantity_discount :606-616
//   _import_attachments (name/raw normalization)   :687-723
//   _import_description                           :865-871
//   _retrieve_rebate_val                          :969-980
//   _retrieve_charge_allowance_vals                :983-1000
//   _get_basis_qty                                :1002-1007
//   _get_line_label                               :1153-1155
//   _need_vehicle_id                              :1252-1253
//   _import_partner_bank (partner selection)      :784-804
//   _import_rounding_amount (amounts)              :909-943
//
// The XML nodes are reduced to their text values; the ORM line creation is
// the caller's.

import { roundCurrency } from '@odoo/pkg-currency';
import { floatIsZero } from '@odoo/pkg-currency/float-round';

import type { CurrencyRef } from './line-amounts';

export const SUPPORTED_FILE_TYPES: Readonly<Record<string, string>> = {
  'application/pdf': '.pdf',
  'application/vnd.oasis.opendocument.spreadsheet': '.ods',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'image/jpeg': '.jpeg',
  'image/png': '.png',
  'text/csv': '.csv',
};

export interface LineAmounts {
  readonly quantity: number;
  readonly discount: number;
  readonly priceUnit: number;
}

/**
 * _import_fix_line_price_unit_quantity_discount
 * (account_edi_common.py:606-616): when the line subtotal does not match the
 * document's line total at the currency precision, the quantity is kept (or
 * set to 1), the discount dropped and the price unit recomputed from the
 * total.
 */
export function fixLinePriceUnitQuantityDiscount(
  quantity: number,
  discount: number,
  priceUnit: number,
  lineTotalAmount: number | null | undefined,
  currency: CurrencyRef,
): LineAmounts {
  const currentLineSubtotal = (1 - discount / 100) * (quantity * priceUnit);
  if (
    !floatIsZero((lineTotalAmount ?? 0) - currentLineSubtotal, {
      precisionRounding: currency.rounding,
    })
  ) {
    const fixedQuantity = quantity || 1;
    return {
      quantity: fixedQuantity,
      discount: 0,
      priceUnit: (lineTotalAmount ?? 0) / fixedQuantity,
    };
  }
  return { quantity, discount, priceUnit };
}

export interface EmbeddedAttachmentInput {
  readonly name?: string | null;
  readonly mimetype: string;
  readonly text?: string | null;
}

export interface EmbeddedAttachment {
  readonly name: string;
  readonly raw: string;
  readonly mimetype: string;
}

/**
 * _import_attachments (account_edi_common.py:68-104): only a supported
 * mimetype with non-blank text is embedded. The name keeps the file name
 * without directory or existing extension (Windows and POSIX separators both
 * handled) plus the mimetype extension, and the text loses its whitespace and
 * is padded to a multiple of 4.
 */
export function prepareEmbeddedAttachment(
  input: EmbeddedAttachmentInput,
): EmbeddedAttachment | null {
  const extension = SUPPORTED_FILE_TYPES[input.mimetype];
  const text = (input.text ?? '').split(/\s+/).join('');
  if (!extension || !text) {
    return null;
  }
  const fileName = (input.name || 'invoice').split('\\').at(-1)?.split('/').at(-1) ?? 'invoice';
  const baseName = fileName.split('.')[0] ?? 'invoice';
  return {
    name: baseName + extension,
    raw: text + '='.repeat((4 - (text.length % 4)) % 4),
    mimetype: input.mimetype,
  };
}

/** _get_basis_qty (account_edi_common.py:1002-1007): the price base quantity, 1 when absent or zero. */
export function getBasisQty(basisQuantity: number | null | undefined): number {
  if (basisQuantity === null || basisQuantity === undefined || basisQuantity === 0) {
    return 1;
  }
  return basisQuantity;
}

export interface RebateInput {
  readonly rebate?: number | null;
  readonly netPriceUnit?: number | null;
  readonly grossPriceUnit?: number | null;
}

/**
 * _retrieve_rebate_val (account_edi_common.py:969-980): the explicit rebate
 * wins, otherwise the gross minus net unit price when both exist, otherwise 0.
 */
export function retrieveRebateVal(input: RebateInput): number {
  if (input.rebate !== null && input.rebate !== undefined) {
    return input.rebate;
  }
  if (
    input.netPriceUnit !== null &&
    input.netPriceUnit !== undefined &&
    input.grossPriceUnit !== null &&
    input.grossPriceUnit !== undefined
  ) {
    return input.grossPriceUnit - input.netPriceUnit;
  }
  return 0;
}

export interface AllowanceChargeNodeText {
  readonly chargeIndicator?: string | null;
  readonly amount?: string | null;
  readonly reasonCode?: string | null;
  readonly reason?: string | null;
}

export interface Charge {
  readonly amount: number;
  readonly lineQuantity: number;
  readonly reason: string;
  readonly reasonCode: string;
}

/**
 * _retrieve_charge_allowance_vals (account_edi_common.py:983-1000):
 * allowance/charge nodes with a 'true' charge indicator become charges
 * carrying the line quantity; the others sum into the discount amount.
 */
export function retrieveChargeAllowanceVals(
  nodes: readonly AllowanceChargeNodeText[],
  quantity: number,
): { readonly discountAmount: number; readonly charges: readonly Charge[] } {
  const charges: Charge[] = [];
  let discountAmount = 0;
  for (const node of nodes) {
    const chargeIndicator = node.chargeIndicator || 'false';
    const amount = Number(node.amount ?? '0');
    const reasonCode = node.reasonCode ?? '';
    const reason = node.reason ?? '';
    if (chargeIndicator.toLowerCase() === 'true') {
      charges.push({ amount, lineQuantity: quantity, reason, reasonCode });
    } else {
      discountAmount += amount;
    }
  }
  return { discountAmount, charges };
}

// markupsafe.escape, which odoo.tools.html_escape re-exports.
function htmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('>', '&gt;')
    .replaceAll('<', '&lt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * _import_description (account_edi_common.py:865-871): each non-empty note
 * found by the xpaths becomes an escaped paragraph.
 */
export function getImportDescription(notes: readonly (string | null | undefined)[]): string {
  let description = '';
  for (const note of notes) {
    if (note) {
      description += `<p>${htmlEscape(note)}</p>`;
    }
  }
  return description;
}

/** _get_line_label (account_edi_common.py:1153-1155): product name then line name, joined by spaces. */
export function getLineLabel(
  productName: string | null | undefined,
  lineName: string | null | undefined,
): string {
  return [productName, lineName].filter(Boolean).join(' ');
}

/** _need_vehicle_id (account_edi_common.py:1252-1253): vendor bills when the fleet module exists. */
export function needVehicleId(documentType: string, hasFleetVehicle: boolean): boolean {
  return documentType === 'in_invoice' && hasFleetVehicle;
}

export type BankPartnerRole = 'partner' | 'company' | null;

/**
 * _import_partner_bank (account_edi_common.py:784-804): a customer refund or a
 * vendor bill links the bank to the invoice partner, a customer invoice or
 * vendor refund to the company partner.
 */
export function importPartnerBankPartnerRole(moveType: string): BankPartnerRole {
  if (moveType === 'out_refund' || moveType === 'in_invoice') {
    return 'partner';
  }
  if (moveType === 'out_invoice' || moveType === 'in_refund') {
    return 'company';
  }
  return null;
}

export interface RoundingAmountInput {
  readonly roundingAmountText?: string | null;
  readonly qtyFactor: number;
  readonly currency: CurrencyRef;
  readonly companyCurrency: CurrencyRef;
  readonly amountTotalSigned: number;
  readonly amountTotal: number;
}

export interface RoundingAmounts {
  readonly roundingAmountCurrency: number;
  readonly roundingAmount: number;
  readonly inverseRate: number;
}

/**
 * _import_rounding_amount (account_edi_common.py:909-943): the document
 * rounding amount in the document currency, and its company-currency value
 * from the inverse rate of the totals. The Odoo line creation is out of scope.
 */
export function computeRoundingAmounts(input: RoundingAmountInput): RoundingAmounts | null {
  const roundingAmountCurrency = roundCurrency(
    input.qtyFactor * Number(input.roundingAmountText ?? 0),
    input.currency.rounding,
  );
  if (floatIsZero(roundingAmountCurrency, { precisionRounding: input.currency.rounding })) {
    return null;
  }
  const inverseRate = input.amountTotal ? Math.abs(input.amountTotalSigned) / input.amountTotal : 0;
  return {
    roundingAmountCurrency,
    roundingAmount: roundCurrency(
      roundingAmountCurrency * inverseRate,
      input.companyCurrency.rounding,
    ),
    inverseRate,
  };
}

export type LineValsTuple = readonly [
  name: string,
  quantity: number,
  priceUnit: number,
  taxIds: readonly number[],
];

export interface LineVals {
  readonly sequence: 0;
  readonly name: string;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly taxIds: readonly number[];
}

/**
 * _get_line_vals_list (account_move.py:345-358): document allowance/charge
 * tuples become invoice line values above the real lines (sequence 0). The
 * Command.set wrapping is the caller's.
 */
export function getLineValsList(linesVals: readonly LineValsTuple[]): LineVals[] {
  return linesVals.map(([name, quantity, priceUnit, taxIds]) => ({
    sequence: 0,
    name,
    quantity,
    priceUnit,
    taxIds,
  }));
}
