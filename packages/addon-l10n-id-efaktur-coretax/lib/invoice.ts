// Invoice-side Coretax decisions and payload builders.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/account_move.py:173-191
// (kode transaksi and availability computes), :285-373 (download pre-checks,
// delegated), :377-417 (_l10n_id_coretax_build_invoice_vals), :419-443
// (negative-line dispatch), :445-461 (prepare_efaktur_vals), and
// models/account_move_line.py:10-91.

import { roundCurrency } from '@odoo/pkg-currency';
import { floatRepr } from '@odoo/pkg-tax';

import { buyerCountryCode } from './country-codes';
import { DEFAULT_PRODUCT_CODE, DEFAULT_UOM_CODE } from './efaktur-codes';
import { buyerDocumentToXml } from './partner';
import { LINE_PPN_TAX_GROUP_IDS, TAX_GROUP, type EfakturTax } from './tax-groups';

/** `base.IDR` rounding: res_currency_data.xml gives IDR rounding 0.01. */
export const IDR_ROUNDING = 0.01;

/**
 * `_compute_kode_transaksi` (account_move.py:173-177): the invoice copies the
 * commercial partner's transaction code (the partner default is '04').
 */
export function computeKodeTransaksi(commercialPartnerCode: string | null): string | null {
  return commercialPartnerCode;
}

/** The fields `_compute_l10n_id_coretax_efaktur_available` reads (account_move.py:179-191). */
export interface EfakturAvailabilityInput {
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly hasLineTaxes: boolean;
}

/** Whether the Coretax fields are shown: Indonesian company, customer invoice, some line tax. */
export function isEfakturAvailable(input: EfakturAvailabilityInput): boolean {
  return input.countryCode === 'ID' && input.moveType === 'out_invoice' && input.hasLineTaxes;
}

/** Everything `_l10n_id_coretax_build_invoice_vals` reads from the move and partner. */
export interface EfakturInvoiceHeaderInput {
  readonly companyVat: string;
  /** Invoice date as an ISO date string, Odoo `fields.Date`. */
  readonly invoiceDate: string;
  readonly trxCode: string | null;
  readonly customDoc?: string | null;
  /** Custom document date as an ISO date string; rendered as %m%Y. */
  readonly customDocMonthYear?: string | null;
  readonly name: string;
  /** `_l10n_id_efaktur_tku_branch()` of the company partner. */
  readonly sellerTku: string;
  readonly buyerDocumentType?: string | null;
  readonly buyerVat?: string | null;
  readonly buyerCountryCode?: string | null;
  readonly buyerDocumentNumber?: string | null;
  readonly buyerName: string;
  /** `_display_address(separator=' ')` of the invoice partner, already formatted. */
  readonly buyerAddress: string;
  readonly buyerEmail?: string | null;
  /** `_l10n_id_efaktur_tku_branch()` of the commercial partner. */
  readonly buyerTku: string;
  readonly addInfo07?: string | null;
  readonly facilityInfo07?: string | null;
  readonly addInfo08?: string | null;
  readonly facilityInfo08?: string | null;
}

/** The TaxInvoice node values (efaktur_templates.xml:26-45). */
export interface EfakturInvoiceHeaderVals {
  TIN: string;
  TaxInvoiceDate: string;
  TaxInvoiceOpt: 'Normal';
  TrxCode: string | null;
  AddInfo: string;
  CustomDoc: string;
  CustomDocMonthYear: string;
  RefDesc: string;
  FacilityStamp: string;
  SellerIDTKU: string;
  BuyerDocument: string | null;
  BuyerTin: string;
  BuyerCountry: string | null;
  BuyerDocumentNumber: string;
  BuyerName: string;
  BuyerAdress: string;
  BuyerEmail: string;
  BuyerIDTKU: string;
}

function isoDate(value: string): string {
  return value.slice(0, 10);
}

function monthYear(value: string): string {
  const date = isoDate(value);
  return `${date.slice(5, 7)}${date.slice(0, 4)}`;
}

/**
 * `_l10n_id_coretax_build_invoice_vals` (account_move.py:377-417): the
 * TaxInvoice header values. `buyerVat` is expected to be set (the download
 * pre-check enforces it); a missing one contributes an empty prefix.
 */
export function buildInvoiceVals(input: EfakturInvoiceHeaderInput): EfakturInvoiceHeaderVals {
  const vals: EfakturInvoiceHeaderVals = {
    TIN: input.companyVat,
    TaxInvoiceDate: isoDate(input.invoiceDate),
    TaxInvoiceOpt: 'Normal',
    TrxCode: input.trxCode,
    AddInfo: '',
    CustomDoc: input.customDoc ?? '',
    CustomDocMonthYear: input.customDocMonthYear ? monthYear(input.customDocMonthYear) : '',
    RefDesc: input.name,
    FacilityStamp: '',
    SellerIDTKU: input.companyVat + input.sellerTku,
    BuyerDocument: buyerDocumentToXml(input.buyerDocumentType),
    BuyerTin: input.buyerDocumentType === 'TIN' ? (input.buyerVat ?? '') : '0000000000000000',
    BuyerCountry: buyerCountryCode(input.buyerCountryCode) ?? null,
    BuyerDocumentNumber: input.buyerDocumentNumber ?? '',
    BuyerName: input.buyerName,
    BuyerAdress: input.buyerAddress,
    BuyerEmail: input.buyerEmail ?? '',
    BuyerIDTKU: (input.buyerVat ?? '') + input.buyerTku,
  };
  if (input.trxCode === '07') {
    vals.AddInfo = input.addInfo07 ?? '';
    vals.FacilityStamp = input.facilityInfo07 ?? '';
  } else if (input.trxCode === '08') {
    vals.AddInfo = input.addInfo08 ?? '';
    vals.FacilityStamp = input.facilityInfo08 ?? '';
  }
  return vals;
}

/** The values `_l10n_id_coretax_build_invoice_line_vals` reads from one base line. */
export interface EfakturLineInput {
  /** `product.type`: 'service' gets Opt B, anything else Opt A. */
  readonly productType: string;
  readonly productCode?: string | null;
  readonly label?: string | null;
  readonly uomCode?: string | null;
  readonly quantity: number;
  /** The line's taxes (`self.tax_ids`). */
  readonly taxes: readonly EfakturTax[];
  /** The already-computed base-line tax details. */
  readonly taxDetails: {
    readonly rawGrossPriceUnit: number;
    readonly discountAmount: number;
    readonly totalExcluded: number;
  };
  /** Decimal places of the invoice currency, for float_repr. */
  readonly decimalPlaces: number;
  /** IDR rounding for OtherTaxBase/VAT/STLG; defaults to {@link IDR_ROUNDING}. */
  readonly idrRounding?: number;
}

/** The GoodService node values (efaktur_templates.xml:5-20). */
export interface EfakturGoodServiceVals {
  Opt: 'A' | 'B';
  Code: string;
  Name: string;
  Unit: string;
  Price: string;
  Qty: string;
  TotalDiscount: string;
  TaxBase: string;
  OtherTaxBase: string;
  VATRate: string;
  VAT: string;
  STLGRate: string;
  STLG: string;
}

/**
 * Python's `str(float)`: integral floats keep a ".0" and exponents keep the
 * sign and at least two digits. Qty and the tax rates are rendered this way in
 * the XML because JavaScript's String() drops the ".0".
 */
function pythonFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  const text = String(value);
  if (!text.includes('e')) return Number.isInteger(value) ? `${text}.0` : text;
  return text.replace(
    /e([+-]?)(\d+)$/,
    (_match, sign: string, digits: string) =>
      `e${sign === '-' ? '-' : '+'}${digits.padStart(2, '0')}`,
  );
}

/**
 * `_l10n_id_coretax_build_invoice_line_vals` (account_move_line.py:18-91): one
 * GoodService payload. TaxBase/Price/TotalDiscount come from the base-line tax
 * details; OtherTaxBase is 11/12 of the tax base for non-luxury PPN and the
 * tax base itself otherwise; VAT and STLG are recomputed from the rounded
 * OtherTaxBase so the XML amounts are self-consistent.
 */
export function buildInvoiceLineVals(input: EfakturLineInput): EfakturGoodServiceVals {
  const rounding = input.idrRounding ?? IDR_ROUNDING;
  const stlgTax = input.taxes.find((tax) => tax.taxGroupId === TAX_GROUP.stlg);
  const ppnTax = input.taxes.find(
    (tax) => tax.taxGroupId !== null && LINE_PPN_TAX_GROUP_IDS.has(tax.taxGroupId),
  );
  const nonLuxuryTax = input.taxes.find((tax) => tax.taxGroupId === TAX_GROUP.nonLuxuryGoods);

  const taxBase = input.taxDetails.totalExcluded;
  const otherTaxBase = ppnTax
    ? nonLuxuryTax
      ? roundCurrency((taxBase * 11) / 12, rounding)
      : taxBase
    : 0;
  const vatRate = ppnTax ? 12 : 0;
  const stlgRate = stlgTax ? stlgTax.amount : 0;
  const vat = roundCurrency((otherTaxBase * vatRate) / 100, rounding);
  const stlg = roundCurrency((stlgRate * otherTaxBase) / 100, rounding);
  const digits = input.decimalPlaces;

  return {
    Opt: input.productType === 'service' ? 'B' : 'A',
    Code: input.productCode || DEFAULT_PRODUCT_CODE,
    Name: (input.label ?? '').replaceAll('\n', ' '),
    Unit: input.uomCode || DEFAULT_UOM_CODE,
    Price: floatRepr(input.taxDetails.rawGrossPriceUnit, digits),
    Qty: pythonFloatRepr(input.quantity),
    TotalDiscount: floatRepr(input.taxDetails.discountAmount, digits),
    TaxBase: floatRepr(taxBase, digits),
    OtherTaxBase: floatRepr(otherTaxBase, digits),
    VATRate: ppnTax ? '12' : '0.0',
    VAT: floatRepr(vat, digits),
    STLGRate: pythonFloatRepr(stlgRate),
    STLG: floatRepr(stlg, digits),
  };
}

/** One posted-candidate move for {@link prepareEfakturVals}. */
export interface EfakturPreparedMove {
  readonly state: string;
  readonly header: EfakturInvoiceHeaderInput;
  /** The base lines after negative-line distribution (the dispatch itself is a gap). */
  readonly lines: readonly EfakturLineInput[];
}

/** A TaxInvoice with its GoodService list. */
export interface EfakturInvoiceVals extends EfakturInvoiceHeaderVals {
  lines: EfakturGoodServiceVals[];
}

/**
 * `prepare_efaktur_vals` (account_move.py:445-461): only posted moves, each
 * header followed by one GoodService per (already distributed) base line.
 */
export function prepareEfakturVals(moves: readonly EfakturPreparedMove[]): EfakturInvoiceVals[] {
  return moves
    .filter((move) => move.state === 'posted')
    .map((move) => ({
      ...buildInvoiceVals(move.header),
      lines: move.lines.map((line) => buildInvoiceLineVals(line)),
    }));
}
