// HSN summary aggregation of Odoo 20's l10n_in
// (l10n_in/models/account_tax.py:65-141). Odoo reuses account's base-line tax
// aggregation helpers; this port takes the already-computed tax details and
// repeats only the grouping and summation those helpers perform for the
// fields the summary reads (tax_amount_currency).

export type GstTaxType = 'igst' | 'cgst' | 'sgst' | 'cess';

/** A tax carrying `l10n_in_gst_tax_type` (computed from its invoice tags, account_tax.py:35-55). */
export interface HsnSummaryTax {
  readonly id: number;
  readonly amount: number;
  readonly gstTaxType: GstTaxType | null;
}

/** The base-line fields `_l10n_in_get_hsn_summary_table` reads. */
export interface HsnSummaryBaseLine {
  readonly hsnCode: string | null;
  readonly uomName: string;
  readonly quantity: number;
  readonly totalExcludedCurrency: number;
  readonly deltaTotalExcludedCurrency: number;
  readonly taxesData: readonly {
    readonly tax: HsnSummaryTax;
    readonly taxAmountCurrency: number;
  }[];
}

export interface HsnSummaryItem {
  readonly l10n_in_hsn_code: string;
  readonly uom_name: string;
  readonly rate: number;
  quantity: number;
  amount_untaxed: number;
  tax_amount_igst: number;
  tax_amount_cgst: number;
  tax_amount_sgst: number;
  tax_amount_cess: number;
}

export interface HsnSummary {
  readonly has_igst: boolean;
  readonly has_gst: boolean;
  readonly has_cess: boolean;
  readonly nb_columns: number;
  readonly display_uom: boolean;
  readonly items: readonly HsnSummaryItem[];
}

const RATE_TAX_TYPES = new Set<GstTaxType>(['igst', 'cgst', 'sgst']);

interface ItemKey {
  readonly hsnCode: string;
  readonly uomName: string;
  readonly rate: number;
}

const itemKey = (key: ItemKey): string => JSON.stringify([key.hsnCode, key.uomName, key.rate]);

const emptyItem = (key: ItemKey): HsnSummaryItem => ({
  l10n_in_hsn_code: key.hsnCode,
  uom_name: key.uomName,
  rate: key.rate,
  quantity: 0.0,
  amount_untaxed: 0.0,
  tax_amount_igst: 0.0,
  tax_amount_cgst: 0.0,
  tax_amount_sgst: 0.0,
  tax_amount_cess: 0.0,
});

const addTaxAmount = (item: HsnSummaryItem, type: GstTaxType, amount: number): void => {
  if (type === 'igst') item.tax_amount_igst += amount;
  else if (type === 'cgst') item.tax_amount_cgst += amount;
  else if (type === 'sgst') item.tax_amount_sgst += amount;
  else item.tax_amount_cess += amount;
};

/**
 * `_l10n_in_get_hsn_summary_table` (account_tax.py:65-141): one row per (HSN
 * code, UoM, GST rate), with quantity and untaxed amount from the base lines
 * and CGST/SGST/IGST/cess amounts from the tax details. Cess does not enter the
 * rate. Lines without an HSN code are dropped. Odoo sums the unique rate taxes
 * in Python set order; here they are summed in tax-details order.
 */
export function hsnSummary(
  baseLines: readonly HsnSummaryBaseLine[],
  displayUom: boolean,
): HsnSummary {
  const gstTaxTypes = new Set<GstTaxType>();
  const items = new Map<string, HsnSummaryItem>();

  const baseKey = (
    line: HsnSummaryBaseLine,
  ): { hsnCode: string | null; uomName: string; rate: number } => {
    const uniqueTaxes = new Map<number, HsnSummaryTax>();
    for (const taxData of line.taxesData) {
      const tax = taxData.tax;
      if (tax.gstTaxType && RATE_TAX_TYPES.has(tax.gstTaxType)) uniqueTaxes.set(tax.id, tax);
    }
    const rate = [...uniqueTaxes.values()].reduce((sum, tax) => sum + tax.amount, 0);
    return { hsnCode: line.hsnCode, uomName: line.uomName, rate };
  };

  const getItem = (key: ItemKey): HsnSummaryItem => {
    const mapKey = itemKey(key);
    let item = items.get(mapKey);
    if (!item) {
      item = emptyItem(key);
      items.set(mapKey, item);
    }
    return item;
  };

  for (const line of baseLines) {
    const key = baseKey(line);
    if (!key.hsnCode) continue;
    const item = getItem({ ...key, hsnCode: key.hsnCode });
    item.quantity += line.quantity;
    item.amount_untaxed += line.totalExcludedCurrency + line.deltaTotalExcludedCurrency;
  }

  // Odoo's second pass: sum tax_amount_currency per (HSN, UoM, rate, GST type).
  const aggregates = new Map<
    string,
    { key: ItemKey & { gstTaxType: GstTaxType }; amount: number }
  >();
  for (const line of baseLines) {
    const key = baseKey(line);
    if (!key.hsnCode) continue;
    for (const taxData of line.taxesData) {
      const gstTaxType = taxData.tax.gstTaxType;
      if (!gstTaxType) continue;
      const grouping = { hsnCode: key.hsnCode, uomName: key.uomName, rate: key.rate, gstTaxType };
      const mapKey = JSON.stringify([
        grouping.hsnCode,
        grouping.uomName,
        grouping.rate,
        grouping.gstTaxType,
      ]);
      const aggregate = aggregates.get(mapKey);
      if (aggregate) aggregate.amount += taxData.taxAmountCurrency;
      else aggregates.set(mapKey, { key: grouping, amount: taxData.taxAmountCurrency });
    }
  }
  for (const { key, amount } of aggregates.values()) {
    const item = getItem(key);
    addTaxAmount(item, key.gstTaxType, amount);
    gstTaxTypes.add(key.gstTaxType);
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
