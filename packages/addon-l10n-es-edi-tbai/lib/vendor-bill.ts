// Bizkaia vendor-bill IVA grouping for the LROE payload.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/account_move.py:338-365.

/** The tax fields the vendor-bill grouping reads. */
export interface TbaiVendorTax {
  readonly id: number;
  readonly l10nEsType: string | null;
  readonly l10nEsBienInversion?: boolean;
  readonly taxScope?: string | null;
  readonly amount?: number;
}

/** One journal item of the vendor bill. */
export interface TbaiVendorLine {
  readonly balance: number;
  readonly displayType: string;
  readonly taxIds: readonly TbaiVendorTax[];
  readonly taxLineId: TbaiVendorTax | null;
  readonly taxRepartitionFactorPercent: number | null;
}

/** One `DetalleIVA` value of the LROE received-invoice block (template_LROE_bizkaia.xml:151-176). */
export interface TbaiVendorIvaValue {
  readonly base: number;
  readonly code: 'C' | 'I' | 'G';
  readonly tax: number;
  readonly rec: TbaiVendorTax;
}

/**
 * `_l10n_es_tbai_get_vendor_bill_tax_values` (account_move.py:338-365): walks
 * the product and tax journal items, skipping ignored taxes and withholding
 * lines for the total, and groups base and tax amounts per tax. The IVA code is
 * `C` (current goods), `I` for investment goods and `G` for services (the
 * service check wins when both apply). A repartition factor of `-100` is a
 * non-deductible tax and gets no tax amount.
 */
export function getVendorBillTaxValues(lines: readonly TbaiVendorLine[]): {
  ivaValues: TbaiVendorIvaValue[];
  amountTotal: number;
} {
  interface Accumulator {
    baseAmount: number;
    taxAmount: number;
    tax: TbaiVendorTax;
  }
  const results = new Map<number, Accumulator>();
  const accumulatorOf = (tax: TbaiVendorTax): Accumulator => {
    let entry = results.get(tax.id);
    if (!entry) {
      entry = { baseAmount: 0, taxAmount: 0, tax };
      results.set(tax.id, entry);
    }
    return entry;
  };

  let amountTotal = 0.0;
  for (const line of lines) {
    if (line.displayType !== 'product' && line.displayType !== 'tax') continue;
    if (
      line.taxIds.some((tax) => tax.l10nEsType === 'ignore') ||
      line.taxLineId?.l10nEsType === 'ignore'
    ) {
      continue;
    }
    if (line.taxLineId?.l10nEsType !== 'retencion') amountTotal += line.balance;
    for (const tax of line.taxIds) {
      if (tax.l10nEsType === 'recargo' || tax.l10nEsType === 'retencion') continue;
      accumulatorOf(tax).baseAmount += line.balance;
    }
    const taxLine = line.taxLineId;
    if (
      taxLine &&
      taxLine.l10nEsType !== 'recargo' &&
      taxLine.l10nEsType !== 'retencion' &&
      line.taxRepartitionFactorPercent !== -100.0
    ) {
      accumulatorOf(taxLine).taxAmount += line.balance;
    }
  }

  const ivaValues: TbaiVendorIvaValue[] = [];
  for (const { baseAmount, taxAmount, tax } of results.values()) {
    let code: TbaiVendorIvaValue['code'] = 'C';
    if (tax.l10nEsBienInversion) code = 'I';
    if (tax.taxScope === 'service') code = 'G';
    ivaValues.push({ base: baseAmount, code, tax: taxAmount, rec: tax });
  }
  return { ivaValues, amountTotal };
}
