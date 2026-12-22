/**
 * The ubl_cii_tax_category_codes l10n_sg adds to account.tax
 * (l10n_sg/models/account_tax.py:10-48), as selection_add entries. The base
 * selection lives in account_edi_ubl_cii; only the SG additions are here.
 *
 * Source: https://docs.peppol.eu/poac/sg/pint-sg/trn-invoice/codelist/Aligned-TaxCategoryCodes/
 */
export interface SgUblTaxCategoryCode {
  readonly code: string;
  readonly label: string;
}

export const SG_UBL_TAX_CATEGORY_CODES: readonly SgUblTaxCategoryCode[] = [
  { code: 'SR', label: 'SR - Local supply of goods and services' },
  { code: 'SRCA-S', label: 'SRCA-S - Customer accounting supply made by the supplier' },
  {
    code: 'SRCA-C',
    label: "SRCA-C - Customer accounting supply made by the customer on supplier's behalf",
  },
  {
    code: 'SROVR-RS',
    label:
      'SROVR-RS - Supply of remote services accountable by the electronic marketplace under the Overseas Vendor Registration Regime',
  },
  {
    code: 'SROVR-LVG',
    label:
      'SROVR-LVG - Supply of low-value goods accountable by the redeliverer or electronic marketplace on behalf of third-party suppliers',
  },
  {
    code: 'SRRC',
    label:
      'SRRC - Reverse charge regime for Business-to-Business ("B2B") supplies of imported services',
  },
  { code: 'SRLVG', label: 'SRLVG - Own supply of low-value goods' },
  { code: 'NA', label: 'NA - Taxable supplies where GST need not be charged' },
  {
    code: 'ZR',
    label: 'ZR - Supplies involving goods for export/ provision of international services',
  },
  {
    code: 'ES33',
    label:
      'ES33 - Specific categories of exempt supplies listed under regulation 33 of the GST (General) Regulations',
  },
  {
    code: 'ESN33',
    label:
      'ESN33 - Exempt supplies other than those listed under regulation 33 of the GST (General) Regulations',
  },
  {
    code: 'DS',
    label: 'DS - Supplies required to be reported pursuant to the GST legislation',
  },
  { code: 'OS', label: 'OS - Supplies outside the scope of the GST Act' },
  { code: 'NG', label: 'NG - Supplies from a company which is not registered for GST' },
  { code: 'TX', label: 'TX - Standard-rated taxable purchase' },
  {
    code: 'TXCA',
    label: 'TXCA - Standard-rated purchases of prescribed goods subject to customer accounting',
  },
  {
    code: 'TXNA',
    label:
      'TXNA - Purchases made under specific GST schemes, such as Gross Margin Scheme ("GMS"), Approved Marine Fuel Trader ("AMFT") Scheme, Approved 3rd Party Logistics ("A3PL") Scheme',
  },
  { code: 'ZP', label: 'ZP - Zero-rated purchases' },
  {
    code: 'IM',
    label:
      'IM - Import of goods (9% GST paid to Singapore Customs on the import of goods into Singapore)',
  },
  {
    code: 'ME',
    label:
      'ME - Import of goods under the Major Exporter Scheme ("MES"), A3PL Scheme or other approved schemes',
  },
  {
    code: 'IGDS',
    label: 'IGDS - Import of goods under the Import GST Deferment Scheme ("IGDS")',
  },
  { code: 'BL', label: 'BL - Disallowed expenses' },
  { code: 'NR', label: 'NR - Purchases received from non-GST registered suppliers' },
  { code: 'EP', label: 'EP - Exempt purchases' },
  {
    code: 'OP',
    label: 'OP - Out-of-scope purchases received from GST-registered suppliers',
  },
  {
    code: 'TXRC-TS',
    label:
      'TXRC-TS - Imported services and LVG claimable by the GST-registered customer under reverse charge',
  },
  {
    code: 'TX-ESS',
    label:
      'TX-ESS - Standard-rated purchases directly attributable to Regulation 33 exempt supplies',
  },
  {
    code: 'TXRC-ESS',
    label:
      'TXRC-ESS - Imported services and LVG claimable by the GST-registered customer under reverse charge that are directly attributable to Regulation 33 exempt supplies',
  },
  {
    code: 'IM-ESS',
    label:
      'IM-ESS - Import of goods with GST paid to Singapore Customs that are directly attributable to Regulation 33 exempt supplies',
  },
  {
    code: 'TX-N33',
    label:
      'TX-N33 - Standard-rated purchases directly attributable to non-Regulation 33 exempt supplies',
  },
  {
    code: 'TXRC-N33',
    label:
      'TXRC-N33 - Imported services and LVG claimable by the GST-registered customer under reverse charge that are directly attributable to non-Regulation 33 exempt supplies',
  },
  {
    code: 'IM-N33',
    label:
      'IM-N33 - Import of goods with GST paid to Singapore Customs that are directly attributable to non-Regulation 33 exempt supplies',
  },
  {
    code: 'TX-RE',
    label:
      'TX-RE - Purchases from GST-registered suppliers that are subject to GST and are either attributable to the making of both taxable and exempt supplies or incurred for the overall running of the business',
  },
  {
    code: 'TXRC-RE',
    label:
      'TXRC-RE - Imported services and LVG claimable by the GST-registered customer under reverse charge that are residual',
  },
  { code: 'TX-LVG', label: 'TX-LVG - Purchase of low-value goods subject to GST' },
  {
    code: 'IM-RE',
    label: 'IM-RE - Import of goods with GST paid to Singapore Customs that are residual',
  },
];

/** Label of one added code, or undefined for a code l10n_sg does not add. */
export function sgUblTaxCategoryLabel(code: string): string | undefined {
  return SG_UBL_TAX_CATEGORY_CODES.find((entry) => entry.code === code)?.label;
}
