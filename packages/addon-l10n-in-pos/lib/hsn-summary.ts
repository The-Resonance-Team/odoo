/**
 * Pure port of the Indian HSN summary table,
 * l10n_in/models/account_tax.py:66-140 (`_l10n_in_get_hsn_summary_table`),
 * and its JavaScript mirror l10n_in/static/src/helpers/hsn_summary.js.
 * l10n_in_pos consumes it for the POS receipt
 * (l10n_in_pos/receipt/pos_order_receipt.py:16).
 *
 * The aggregation is pkg-tax's `aggregateBaseLines`, the port of
 * `_aggregate_base_lines_tax_details` and `_aggregate_base_lines_aggregated_values`
 * (account/models/account_tax.py). The caller supplies base lines whose tax
 * details are already computed and rounded.
 */
import { aggregateBaseLines } from '@odoo/pkg-tax';
import type {
  BaseLineInput,
  BaseLineTaxData,
  BaseLineWithDetails,
  GroupTaxInput,
  GroupingKey,
  TaxInput,
} from '@odoo/pkg-tax';

/** `account.tax.l10n_in_gst_tax_type` values (l10n_in/models/account_tax.py:11-14). */
export type HsnGstTaxType = 'igst' | 'cgst' | 'sgst' | 'cess';

/** A tax carrying `l10n_in_gst_tax_type` (read at account_tax.py:81 and :108). */
export interface HsnTaxInput extends TaxInput {
  readonly l10nInGstTaxType?: HsnGstTaxType | null;
}

/** A base line with the fields the summary reads (account_tax.py:86-87). */
export interface HsnBaseLineInput extends BaseLineInput {
  /** `l10n_in_hsn_code`; `null` is Odoo's False. */
  readonly l10nInHsnCode: string | null;
  /** `product_uom_id.name`. */
  readonly productUomName: string;
  readonly taxes: readonly (HsnTaxInput | GroupTaxInput)[];
}

/** A base line after `computeBaseLinesTaxDetails`, keeping the HSN fields. */
export interface HsnBaseLineWithDetails extends BaseLineWithDetails {
  readonly l10nInHsnCode: string | null;
  readonly productUomName: string;
}

/** One HSN row; the field names are Odoo's dict keys (account_tax.py:68-75, 128). */
export interface HsnSummaryItem {
  readonly l10n_in_hsn_code: string;
  readonly uom_name: string;
  readonly rate: number;
  readonly quantity: number;
  readonly amount_untaxed: number;
  readonly tax_amount_igst: number;
  readonly tax_amount_cgst: number;
  readonly tax_amount_sgst: number;
  readonly tax_amount_cess: number;
}

/** `_l10n_in_get_hsn_summary_table`'s result (account_tax.py:131-140). */
export interface HsnSummary {
  readonly has_igst: boolean;
  readonly has_gst: boolean;
  readonly has_cess: boolean;
  readonly nb_columns: number;
  readonly display_uom: boolean;
  readonly items: readonly HsnSummaryItem[];
}

type TaxAmountField = 'tax_amount_igst' | 'tax_amount_cgst' | 'tax_amount_sgst' | 'tax_amount_cess';

/** The mutable `items_map` value (account_tax.py:68-75). */
type MutableHsnItem = { -readonly [K in keyof HsnSummaryItem]: HsnSummaryItem[K] };

interface HsnGroupingKey extends GroupingKey {
  readonly hsnCode: string | null;
  readonly uomName: string;
  readonly rate: number;
  readonly gstTaxType: string | null;
}

interface BaseGroupingKey {
  readonly hsnCode: string | null;
  readonly uomName: string;
  readonly rate: number;
}

/**
 * `get_base_line_grouping_key` (account_tax.py:77-89): the rate is the sum of
 * the amounts of the distinct IGST/CGST/SGST taxes, so a tax group counts each
 * child once. Odoo iterates a Python set; here the first-seen order of a Map
 * is used (the sum can differ only by float association order).
 */
function baseLineGroupingKey(baseLine: HsnBaseLineWithDetails): BaseGroupingKey {
  const uniqueTaxes = new Map<number, number>();
  for (const taxData of baseLine.taxDetails.taxesData) {
    const tax = taxData.tax as HsnTaxInput;
    if (
      tax.l10nInGstTaxType === 'igst' ||
      tax.l10nInGstTaxType === 'cgst' ||
      tax.l10nInGstTaxType === 'sgst'
    ) {
      uniqueTaxes.set(tax.id, tax.amount);
    }
  }
  let rate = 0;
  for (const amount of uniqueTaxes.values()) {
    rate += amount;
  }
  return { hsnCode: baseLine.l10nInHsnCode, uomName: baseLine.productUomName, rate };
}

/** The identity of an `items_map` entry: a frozendict of these three fields in Odoo. */
function itemKey(key: BaseGroupingKey): string {
  return JSON.stringify([key.hsnCode, key.uomName, key.rate]);
}

/** The `key` of the aggregation grouping key: every field it groups by. */
function groupingKeyText(key: BaseGroupingKey, gstTaxType: string | null): string {
  return JSON.stringify([key.hsnCode, key.uomName, key.rate, gstTaxType]);
}

/** `items_map[key]`, a defaultdict entry: created with zero amounts on first use. */
function itemFor(items: Map<string, MutableHsnItem>, key: BaseGroupingKey): MutableHsnItem {
  const text = itemKey(key);
  let item = items.get(text);
  if (!item) {
    item = {
      l10n_in_hsn_code: key.hsnCode ?? '',
      uom_name: key.uomName,
      rate: key.rate,
      quantity: 0.0,
      amount_untaxed: 0.0,
      tax_amount_igst: 0.0,
      tax_amount_cgst: 0.0,
      tax_amount_sgst: 0.0,
      tax_amount_cess: 0.0,
    };
    items.set(text, item);
  }
  return item;
}

function taxAmountField(gstTaxType: string): TaxAmountField {
  switch (gstTaxType) {
    case 'igst':
      return 'tax_amount_igst';
    case 'cgst':
      return 'tax_amount_cgst';
    case 'sgst':
      return 'tax_amount_sgst';
    case 'cess':
      return 'tax_amount_cess';
    default:
      throw new Error(`unknown l10n_in_gst_tax_type: ${gstTaxType}`);
  }
}

/**
 * `_l10n_in_get_hsn_summary_table` (l10n_in/models/account_tax.py:66-140):
 * group the lines by HSN code, UoM name and GST rate, then add each line's
 * quantity, untaxed amount and GST/IGST/CESS tax amounts.
 */
export function hsnSummaryTable(
  baseLines: readonly HsnBaseLineWithDetails[],
  displayUom: boolean,
): HsnSummary {
  const gstTaxTypes = new Set<string>();
  const items = new Map<string, MutableHsnItem>();

  // quantity / amount_untaxed (account_tax.py:91-102).
  for (const baseLine of baseLines) {
    const key = baseLineGroupingKey(baseLine);
    if (!key.hsnCode) {
      continue;
    }
    const item = itemFor(items, key);
    item.quantity += baseLine.quantity;
    item.amount_untaxed +=
      baseLine.taxDetails.totalExcludedCurrency + baseLine.taxDetails.deltaTotalExcludedCurrency;
  }

  // Tax amounts (account_tax.py:104-129).
  const baseLinesAggregatedValues = aggregateBaseLines<HsnGroupingKey>(
    baseLines,
    (baseLine, taxData: BaseLineTaxData | null) => {
      if (!taxData) {
        return null;
      }
      const key = baseLineGroupingKey(baseLine as HsnBaseLineWithDetails);
      const gstTaxType = (taxData.tax as HsnTaxInput).l10nInGstTaxType ?? null;
      return { key: groupingKeyText(key, gstTaxType), ...key, gstTaxType };
    },
  );
  for (const values of baseLinesAggregatedValues.values()) {
    const groupingKey = values.groupingKey;
    if (!groupingKey || !groupingKey.hsnCode || !groupingKey.gstTaxType) {
      continue;
    }
    const item = itemFor(items, groupingKey);
    item[taxAmountField(groupingKey.gstTaxType)] += values.taxAmountCurrency;
    gstTaxTypes.add(groupingKey.gstTaxType);
  }

  return {
    has_igst: gstTaxTypes.has('igst'),
    has_gst: gstTaxTypes.has('cgst') || gstTaxTypes.has('sgst'),
    has_cess: gstTaxTypes.has('cess'),
    nb_columns: 5 + gstTaxTypes.size,
    display_uom: displayUom,
    items: [...items.values()],
  };
}
