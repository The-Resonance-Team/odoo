// Pure port of the stock e-waybill tax details and item payload.
// Source: odoo-old/addons/l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:180-286
// (Odoo 20 @ 67611077d3ee). `compute_all` is @odoo/pkg-tax; the l10n_in value
// helpers are ported in ./values.
import { computeAll } from '@odoo/pkg-tax';
import type { GroupTaxInput, OpaqueId, RoundingMethodInput, TaxInput } from '@odoo/pkg-tax';

import { extractDigits, l10nInRoundValue, truncateCodePoints } from './values';

export type GstTaxName = 'igst' | 'sgst' | 'cgst' | 'cess' | 'cess_non_advol' | 'other';

/** The `l10n_in.tax_tag_*` ids the stock e-waybill classifies taxes by. */
export interface GstTagIds {
  readonly igst: number;
  readonly sgst: number;
  readonly cgst: number;
  readonly cess: number;
}

/** One `taxes['taxes']` entry after the stock e-waybill rate/amount classification. */
export interface ClassifiedTax {
  readonly taxId: number;
  readonly taxName: GstTaxName;
  /** `account.tax.amount` */
  readonly rate: number;
  /** The computed tax amount of this repartition line */
  readonly amount: number;
  readonly tagIds: readonly OpaqueId[];
}

/** `compute_all()`'s totals plus the classified tax entries. */
export interface MoveTaxDetails {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  readonly totalVoid: number;
  readonly taxes: readonly ClassifiedTax[];
}

export interface StockMoveTaxInput {
  /** `ewaybill_price_unit` */
  readonly priceUnit: number;
  /** `quantity` */
  readonly quantity: number;
  /** `ewaybill_tax_ids` */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** `company_id.tax_calculation_rounding_method` */
  readonly roundingMethod: RoundingMethodInput;
  readonly gstTagIds: GstTagIds;
}

function flattenTaxes(taxes: readonly (TaxInput | GroupTaxInput)[]): Map<number, TaxInput> {
  const byId = new Map<number, TaxInput>();
  for (const tax of taxes) {
    if (tax.amountType === 'group') {
      for (const child of tax.children) byId.set(child.id, child);
    } else {
      byId.set(tax.id, tax);
    }
  }
  return byId;
}

function classifyTax(tax: TaxInput, tagIds: readonly OpaqueId[], gstTagIds: GstTagIds): GstTaxName {
  let taxName: GstTaxName = 'other';
  for (const gst of ['igst', 'sgst', 'cgst'] as const) {
    if (tagIds.includes(gstTagIds[gst])) taxName = gst;
  }
  if (tagIds.includes(gstTagIds.cess)) {
    taxName = tax.amountType !== 'percent' ? 'cess_non_advol' : 'cess';
  }
  return taxName;
}

/**
 * `_l10n_in_tax_details_by_stock_move` (l10n_in_ewaybill.py:197-216): compute
 * the move taxes and classify every repartition-line entry by its GST tag (the
 * last matching of igst, sgst, cgst wins; a cess tag overrides, split into
 * cess_non_advol for non-percent taxes), keeping the tax rate and amount.
 */
export function taxDetailsByStockMove(input: StockMoveTaxInput): MoveTaxDetails {
  const computed = computeAll({
    priceUnit: input.priceUnit,
    quantity: input.quantity,
    taxes: input.taxes,
    roundingMethod: input.roundingMethod,
  });
  const taxById = flattenTaxes(input.taxes);
  const taxes = computed.taxesData.map((data): ClassifiedTax => {
    const tax = taxById.get(data.taxId);
    if (!tax) throw new Error(`Missing tax definition for tax ${data.taxId}`);
    return {
      taxId: data.taxId,
      taxName: classifyTax(tax, data.tagIds, input.gstTagIds),
      rate: tax.amount,
      amount: data.taxAmount,
      tagIds: data.tagIds,
    };
  });
  return {
    totalExcluded: computed.totalExcluded,
    totalIncluded: computed.totalIncluded,
    totalVoid: computed.totalVoid,
    taxes,
  };
}

export interface EwaybillStockMove {
  readonly id: number;
  /** `product_id.name` */
  readonly productName: string | null;
  /** `product_id.l10n_in_hsn_code` */
  readonly productHsnCode: string | null;
  /** `description_picking` */
  readonly descriptionPicking: string | null;
  /** `quantity` */
  readonly quantity: number;
  /** `uom_id.l10n_in_code` */
  readonly uomCode: string | null;
}

export interface StockMoveWithTaxDetails {
  readonly move: EwaybillStockMove;
  readonly details: MoveTaxDetails;
}

export interface StockTaxTotals {
  /** `line_tax_details`, keyed by move id */
  readonly lineTaxDetails: ReadonlyMap<number, MoveTaxDetails>;
  /** `tax_details`: the three totals plus `<tax name>_rate` and `<tax name>_amount` */
  readonly taxDetails: Readonly<Record<string, number>>;
}

/**
 * `_l10n_in_tax_details_for_stock` (l10n_in_ewaybill.py:180-195): aggregate the
 * per-move totals and every classified rate and amount by tax name.
 */
export function taxDetailsForStock(moves: readonly StockMoveWithTaxDetails[]): StockTaxTotals {
  const lineTaxDetails = new Map<number, MoveTaxDetails>();
  const totals: Record<string, number> = {};
  const add = (key: string, value: number): void => {
    totals[key] = (totals[key] ?? 0) + value;
  };
  for (const { move, details } of moves) {
    lineTaxDetails.set(move.id, details);
    add('total_excluded', details.totalExcluded);
    add('total_included', details.totalIncluded);
    add('total_void', details.totalVoid);
    for (const tax of details.taxes) {
      add(`${tax.taxName}_rate`, tax.rate);
      add(`${tax.taxName}_amount`, tax.amount);
    }
  }
  return { lineTaxDetails, taxDetails: totals };
}

export interface EwaybillLineDetails {
  readonly productName: string;
  readonly hsnCode: string;
  readonly productDesc: string;
  readonly quantity: number;
  readonly qtyUnit: string;
  readonly taxableAmount: number;
  readonly igstRate?: number;
  readonly cgstRate?: number;
  readonly sgstRate?: number;
  readonly cessRate?: number;
  readonly cessNonadvol?: number;
}

/**
 * `_get_l10n_in_ewaybill_line_details` (l10n_in_ewaybill.py:218-256) for a
 * picking: product and description truncated to 100 code points, HSN digits,
 * the UoM code before '-', the rounded untaxed amount and the GST/cess rates.
 * When no GST rate is found all three GST rate keys are 0.
 */
export function ewaybillLineDetails(
  line: EwaybillStockMove,
  taxDetails: MoveTaxDetails,
): EwaybillLineDetails {
  const gstRates: { igstRate?: number; cgstRate?: number; sgstRate?: number } = {};
  let cessRate: number | undefined;
  let cessNonadvol: number | undefined;
  for (const tax of taxDetails.taxes) {
    for (const gst of ['sgst', 'cgst', 'igst'] as const) {
      if (tax.taxName === gst && tax.rate) {
        gstRates[`${gst}Rate`] = l10nInRoundValue(tax.rate);
      }
    }
    if (tax.taxName === 'cess' && tax.rate) cessRate = l10nInRoundValue(tax.rate);
    if (tax.taxName === 'cess_non_advol' && tax.amount) {
      cessNonadvol = l10nInRoundValue(tax.amount);
    }
  }
  const hasGstRate = Object.keys(gstRates).length > 0;
  return {
    productName: truncateCodePoints(line.productName ?? '', 100),
    hsnCode: extractDigits(line.productHsnCode),
    productDesc: line.descriptionPicking ? truncateCodePoints(line.descriptionPicking, 100) : '',
    quantity: line.quantity,
    qtyUnit: line.uomCode ? line.uomCode.split('-')[0] : 'OTH',
    taxableAmount: l10nInRoundValue(taxDetails.totalExcluded),
    ...(hasGstRate ? gstRates : { igstRate: 0, cgstRate: 0, sgstRate: 0 }),
    ...(cessRate ? { cessRate } : {}),
    ...(cessNonadvol ? { cessNonadvol } : {}),
  };
}

export interface StockTaxPayload {
  readonly itemList: readonly EwaybillLineDetails[];
  readonly totalValue: number;
  readonly cgstValue: number;
  readonly sgstValue: number;
  readonly igstValue: number;
  readonly cessValue: number;
  readonly cessNonAdvolValue: number;
  readonly otherValue: number;
  readonly totInvValue: number;
}

/**
 * `_prepare_ewaybill_tax_details_json_payload` (l10n_in_ewaybill.py:258-286) for
 * a picking: one item per move plus the rounded totals. `cessNonAdvolValue`
 * and `otherValue` read the outer details dict in Odoo (:276-281), where those
 * keys never exist, so they are always 0.
 */
export function prepareStockTaxDetailsJsonPayload(
  moves: readonly StockMoveWithTaxDetails[],
): StockTaxPayload {
  const { taxDetails } = taxDetailsForStock(moves);
  const total = (key: string): number => l10nInRoundValue(taxDetails[key] ?? 0);
  return {
    itemList: moves.map(({ move, details }) => ewaybillLineDetails(move, details)),
    totalValue: total('total_excluded'),
    cgstValue: total('cgst_amount'),
    sgstValue: total('sgst_amount'),
    igstValue: total('igst_amount'),
    cessValue: total('cess_amount'),
    cessNonAdvolValue: l10nInRoundValue(0),
    otherValue: l10nInRoundValue(0),
    totInvValue: total('total_included'),
  };
}
