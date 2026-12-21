// Tax definitions of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/template/account.tax-pa.csv:2-61
// (15 taxes, each with the four standard repartition lines). Odoo loads the
// CSV through the chart template; this module keeps the definitions and
// performs no ORM work.

/** One account.tax.repartition.line definition. */
export interface PaRepartitionLineRow {
  readonly repartitionType: 'base' | 'tax';
  readonly documentType: 'invoice' | 'refund';
  /** Account of a tax line; base lines carry none in this chart. */
  readonly accountXmlid: string | null;
}

/** One account.tax definition. */
export interface PaTaxRow {
  readonly xmlid: string;
  readonly name: string;
  readonly nameEs: string;
  readonly description: string;
  readonly descriptionEs: string;
  readonly invoiceLabel: string;
  readonly invoiceLabelEs: string;
  /** Exact CSV decimal text: '0.02' stays '0.02'. */
  readonly amount: string;
  readonly amountType: 'percent' | 'fixed';
  readonly typeTaxUse: 'sale' | 'purchase';
  readonly taxGroupXmlid: string;
  readonly active: boolean;
  readonly repartitionLines: readonly PaRepartitionLineRow[];
  /** Fiscal positions that map this tax (the CSV fiscal_position_ids). */
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces in a fiscal position (original_tax_ids). */
  readonly originalTaxXmlids: readonly string[];
}

interface PaTaxSpec {
  readonly xmlid: string;
  readonly name: string;
  readonly description: string;
  readonly descriptionEs: string;
  readonly invoiceLabel?: string;
  readonly invoiceLabelEs?: string;
  readonly amount?: string;
  readonly amountType?: 'percent' | 'fixed';
  readonly typeTaxUse: 'sale' | 'purchase';
  readonly taxGroupXmlid: string;
  /** Account of the tax repartition lines; absent means no tax line account. */
  readonly taxAccountXmlid?: string | null;
  readonly active?: boolean;
  readonly fiscalPositionXmlids?: readonly string[];
  readonly originalTaxXmlids?: readonly string[];
}

// The CSV writes one base and one tax line for invoices, then the same pair
// for refunds (account.tax-pa.csv continuation rows 3-5 and following).
function paRepartitionLines(taxAccountXmlid: string | null): readonly PaRepartitionLineRow[] {
  return [
    { repartitionType: 'base', documentType: 'invoice', accountXmlid: null },
    { repartitionType: 'tax', documentType: 'invoice', accountXmlid: taxAccountXmlid },
    { repartitionType: 'base', documentType: 'refund', accountXmlid: null },
    { repartitionType: 'tax', documentType: 'refund', accountXmlid: taxAccountXmlid },
  ];
}

function paTax(spec: PaTaxSpec): PaTaxRow {
  const taxAccountXmlid = spec.taxAccountXmlid ?? null;
  return {
    xmlid: spec.xmlid,
    name: spec.name,
    nameEs: spec.name,
    description: spec.description,
    descriptionEs: spec.descriptionEs,
    invoiceLabel: spec.invoiceLabel ?? spec.description,
    invoiceLabelEs: spec.invoiceLabelEs ?? spec.descriptionEs,
    amount: spec.amount ?? '0',
    amountType: spec.amountType ?? 'percent',
    typeTaxUse: spec.typeTaxUse,
    taxGroupXmlid: spec.taxGroupXmlid,
    active: spec.active ?? true,
    repartitionLines: paRepartitionLines(taxAccountXmlid),
    fiscalPositionXmlids: spec.fiscalPositionXmlids ?? [],
    originalTaxXmlids: spec.originalTaxXmlids ?? [],
  };
}

/** The 15 taxes, in CSV order. */
export const PA_TAXES: readonly PaTaxRow[] = [
  paTax({
    xmlid: 'itbms_7_sale',
    name: '7%',
    description: 'ITBMS 7% Sale',
    descriptionEs: 'ITBMS 7% Venta',
    amount: '7',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_7',
    taxAccountXmlid: '2_1_03_01',
  }),
  paTax({
    xmlid: 'itbms_7_purchase',
    name: '7%',
    description: 'ITBMS 7% Purchase',
    descriptionEs: 'ITBMS 7% Compra',
    amount: '7',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_7',
    taxAccountXmlid: '1_1_05_02',
  }),
  paTax({
    xmlid: 'itbms_10_sale',
    name: '10%',
    description: 'ITBMS 10% Sale',
    descriptionEs: 'ITBMS 10% Venta',
    amount: '10',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_10',
    taxAccountXmlid: '2_1_03_01',
  }),
  paTax({
    xmlid: 'itbms_10_purchase',
    name: '10%',
    description: 'ITBMS 10% Purchase',
    descriptionEs: 'ITBMS 10% Compra',
    amount: '10',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_10',
    taxAccountXmlid: '1_1_05_02',
  }),
  paTax({
    xmlid: 'itbms_15_sale',
    name: '15%',
    description: 'ITBMS 15% Sale',
    descriptionEs: 'ITBMS 15% Venta',
    amount: '15',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_15',
    taxAccountXmlid: '2_1_03_01',
  }),
  paTax({
    xmlid: 'itbms_15_purchase',
    name: '15%',
    description: 'ITBMS 15% Purchase',
    descriptionEs: 'ITBMS 15% Compra',
    amount: '15',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_15',
    taxAccountXmlid: '1_1_05_02',
  }),
  paTax({
    xmlid: 'itbms_exempt_sale',
    name: 'Exempt',
    description: 'ITBMS Exempt Sale',
    descriptionEs: 'ITBMS Exento Venta',
    invoiceLabel: 'ITBMS Exempt',
    invoiceLabelEs: 'ITBMS Exento',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_exempt',
    fiscalPositionXmlids: ['fp_zona_franca'],
    originalTaxXmlids: ['itbms_7_sale', 'itbms_10_sale', 'itbms_15_sale'],
  }),
  paTax({
    xmlid: 'itbms_exempt_purchase',
    name: 'Exempt',
    description: 'ITBMS Exempt Purchase',
    descriptionEs: 'ITBMS Exento Compra',
    invoiceLabel: 'ITBMS Exempt',
    invoiceLabelEs: 'ITBMS Exento',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_exempt',
    fiscalPositionXmlids: ['fp_foreign', 'fp_zona_franca'],
    originalTaxXmlids: ['itbms_7_purchase', 'itbms_10_purchase', 'itbms_15_purchase'],
  }),
  paTax({
    xmlid: 'itbms_0_export_sale',
    name: '0% Export',
    description: 'ITBMS 0% Export Sale',
    descriptionEs: 'ITBMS 0% Exportación Venta',
    invoiceLabel: 'ITBMS 0% Export',
    invoiceLabelEs: 'ITBMS 0% Exportación',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_0',
    fiscalPositionXmlids: ['fp_foreign'],
    originalTaxXmlids: ['itbms_7_sale', 'itbms_10_sale', 'itbms_15_sale'],
  }),
  paTax({
    xmlid: 'itbms_non_taxable_sale',
    name: 'Non-taxable',
    description: 'ITBMS Non-taxable Sale',
    descriptionEs: 'ITBMS No Gravado Venta',
    invoiceLabel: 'ITBMS Non-taxable',
    invoiceLabelEs: 'ITBMS No Gravado',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_non_taxable',
  }),
  paTax({
    xmlid: 'itbms_non_taxable_purchase',
    name: 'Non-taxable',
    description: 'ITBMS Non-taxable Purchase',
    descriptionEs: 'ITBMS No Gravado Compra',
    invoiceLabel: 'ITBMS Non-taxable',
    invoiceLabelEs: 'ITBMS No Gravado',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_non_taxable',
  }),
  paTax({
    xmlid: 'oti_sume_911_purchase',
    name: 'SUME 911 1%',
    description: 'SUME 911 1% Purchase',
    descriptionEs: 'SUME 911 1% Compra',
    invoiceLabel: 'SUME 911 1%',
    amount: '1',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_oti',
    taxAccountXmlid: '5_2_04_02',
  }),
  paTax({
    xmlid: 'oti_portabilidad_purchase',
    name: 'Number Portability Fee',
    description: 'Number Portability Fee Purchase',
    descriptionEs: 'Tasa de Portabilidad Numérica Compra',
    invoiceLabel: 'Number Portability',
    invoiceLabelEs: 'Portabilidad Numérica',
    amount: '0.02',
    amountType: 'fixed',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_oti',
    taxAccountXmlid: '5_2_04_02',
  }),
  paTax({
    xmlid: 'oti_seguro_purchase',
    name: 'Insurance Premium Tax 5%',
    description: 'Insurance Premium Tax 5% Purchase',
    descriptionEs: 'Impuesto sobre Primas de Seguro 5% Compra',
    invoiceLabel: 'Insurance Tax 5%',
    invoiceLabelEs: 'Impuesto sobre Seguro 5%',
    amount: '5',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_oti',
    taxAccountXmlid: '5_2_04_02',
  }),
  paTax({
    xmlid: 'isc_purchase',
    name: 'ISC',
    description: 'ISC Purchase',
    descriptionEs: 'ISC Compra',
    invoiceLabel: 'ISC',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_isc',
    taxAccountXmlid: '5_2_04_02',
    active: false,
  }),
];

/** Tax lookup by chart-template xmlid. */
export const PA_TAXES_BY_XMLID: ReadonlyMap<string, PaTaxRow> = new Map(
  PA_TAXES.map((row) => [row.xmlid, row]),
);

/** Taxes a fiscal position maps, in CSV order. */
export function paTaxesForFiscalPosition(xmlid: string): readonly PaTaxRow[] {
  return PA_TAXES.filter((tax) => tax.fiscalPositionXmlids.includes(xmlid));
}

/** Taxes of one use (sale or purchase), in CSV order. */
export function paTaxesByUse(typeTaxUse: 'sale' | 'purchase'): readonly PaTaxRow[] {
  return PA_TAXES.filter((tax) => tax.typeTaxUse === typeTaxUse);
}
