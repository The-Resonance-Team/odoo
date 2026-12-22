// Facturae import decisions and field mapping.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py (Odoo 20
// @ 67611077d3ee), the IMPORT section :593-831. The XML tree, the ORM search
// and the partner/product/tax creation stay in the caller: these functions
// take the already extracted node values and decide what to write.

import { floatCompare } from '@odoo/pkg-currency/float-round';

/** The two Facturae root tags _get_import_file_type recognizes (:595-605). */
export const FACTURAE_ROOT_TAGS: readonly string[] = Object.freeze([
  '{http://www.facturae.es/Facturae/2014/v3.2.1/Facturae}Facturae',
  '{http://www.facturae.gob.es/formato/Versiones/Facturaev3_2_2.xml}Facturae',
]);

/** _get_import_file_type (account_move.py:593-606): is this tree a Facturae file? */
export function isFacturaeRootTag(tag: string | null | undefined): boolean {
  return tag !== null && tag !== undefined && FACTURAE_ROOT_TAGS.includes(tag);
}

/**
 * _import_get_partner (account_move.py:637-643): a vendor bill reads the
 * seller party, a customer invoice the buyer party.
 */
export function importPartyTag(isBill: boolean): 'SellerParty' | 'BuyerParty' {
  return isBill ? 'SellerParty' : 'BuyerParty';
}

/** What the invoice total decides about the move type. */
export interface ImportMoveTypeResult {
  readonly moveType: string;
  readonly refMultiplier: number;
  readonly isRefund: boolean;
}

/**
 * _import_invoice_facturae_invoice (account_move.py:679-686): a negative
 * InvoiceTotal turns the move into a refund of its direction and flips the
 * line signs.
 */
export function importMoveType(
  invoiceTotal: number | null | undefined,
  moveType: string,
): ImportMoveTypeResult {
  const isRefund = invoiceTotal ? invoiceTotal < 0 : false;
  if (!isRefund) {
    return { moveType, refMultiplier: 1, isRefund: false };
  }
  return {
    moveType: moveType.startsWith('in_') ? 'in_refund' : 'out_refund',
    refMultiplier: -1,
    isRefund: true,
  };
}

/** The product lookup key parsed from an ItemDescription. */
export interface ProductCodeAndName {
  readonly defaultCode?: string;
  readonly name: string;
}

/**
 * _search_product_for_import (account_move.py:823-831): Odoo's exported lines
 * read "[default_code] name"; the bracket group is optional.
 */
export function parseProductCodeAndName(itemDescription: string): ProductCodeAndName {
  const match = /^(?:\[(?<defaultCode>.*?)\]\s)?(?<name>.*)/.exec(itemDescription);
  if (!match?.groups) return { name: itemDescription };
  return { defaultCode: match.groups.defaultCode, name: match.groups.name as string };
}

/** One term of an Odoo search domain. */
export type DomainTerm = readonly [
  field: string,
  operator: string,
  value: string | number | boolean,
];

/** What _search_tax_for_import searches with. */
export interface TaxSearchInput {
  readonly companyId: number;
  readonly amount: number;
  readonly isFixed: boolean;
  readonly isWithheld: boolean;
  readonly isPurchase: boolean;
  readonly priceIncluded: boolean;
}

/**
 * _search_tax_for_import (account_move.py:812-821): the tax search domain.
 * A withheld tax is searched with the negated amount, which is why the
 * imported tax amounts are [21.0, -20.0] in test_import_withheld_taxes.
 */
export function taxSearchDomain(input: TaxSearchInput): readonly DomainTerm[] {
  return [
    ['company_id', '=', input.companyId],
    ['amount', '=', input.isWithheld ? -1.0 * input.amount : input.amount],
    ['amount_type', '=', input.isFixed ? 'fixed' : 'percent'],
    ['type_tax_use', '=', input.isPurchase ? 'purchase' : 'sale'],
    ['price_include', '=', input.priceIncluded],
  ];
}

/** The TaxRate/TaxableBase/TaxAmount strings of one imported tax node. */
export interface FixedTaxCheckInput {
  readonly taxRate: string | null | undefined;
  readonly taxableBase: string | null | undefined;
  readonly taxAmount: string | null | undefined;
  readonly currencyRounding: number;
}

/**
 * _import_fill_invoice_line_taxes (account_move.py:785-810): the TaxRate node
 * is not guaranteed to be a percentage; when base * rate / 100 differs from
 * the tax amount at currency precision, it is a fixed amount instead. An
 * empty node is skipped like Python's falsy string.
 */
export function isFixedTaxAmount(input: FixedTaxCheckInput): boolean {
  if (!input.taxRate || !input.taxableBase || !input.taxAmount) return false;
  const expected = Number(input.taxableBase) * (Number(input.taxRate) / 100);
  return (
    floatCompare(expected, Number(input.taxAmount), {
      precisionRounding: input.currencyRounding,
    }) !== 0
  );
}

/** The DiscountRate / ChargeRate texts of one imported line. */
export interface ImportLineDiscountInput {
  readonly discountRates: readonly number[];
  readonly chargeRates: readonly number[];
}

/**
 * _import_invoice_fill_lines (account_move.py:760-771): the line discount is
 * the sum of its DiscountRate nodes minus the sum of its ChargeRate nodes.
 */
export function importLineDiscount(input: ImportLineDiscountInput): number {
  const discount = input.discountRates.reduce((sum, rate) => sum + rate, 0);
  const charge = input.chargeRates.reduce((sum, rate) => sum + rate, 0);
  return discount - charge;
}

/** The node texts _import_invoice_facturae_invoice reads (:688-728). */
export interface ImportedInvoiceFieldsInput {
  readonly invoiceTotal: number | null;
  readonly moveType: string;
  readonly currencyCode?: string | null;
  readonly issueDate?: string | null;
  readonly installmentDueDate?: string | null;
  readonly invoiceNumber?: string | null;
  readonly legalReferences?: readonly (string | null)[] | null;
}

/**
 * The field assignments of _import_invoice_facturae_invoice
 * (account_move.py:677-733). Odoo writes a field only when the node is set, so
 * the optional keys are absent rather than null; the narration is always
 * written. The currency existence search stays in the caller, as does the
 * product/tax lookup of the lines.
 */
export interface ImportedInvoiceFields {
  readonly moveType: string;
  readonly refMultiplier: number;
  readonly currencyCode?: string;
  readonly invoiceDate?: string;
  readonly invoiceDateDue?: string;
  readonly ref?: string;
  readonly narration: string;
}

export function importInvoiceFields(input: ImportedInvoiceFieldsInput): ImportedInvoiceFields {
  const move = importMoveType(input.invoiceTotal, input.moveType);
  const result: {
    moveType: string;
    refMultiplier: number;
    currencyCode?: string;
    invoiceDate?: string;
    invoiceDateDue?: string;
    ref?: string;
    narration: string;
  } = {
    moveType: move.moveType,
    refMultiplier: move.refMultiplier,
    narration: (input.legalReferences ?? [])
      .filter((reference): reference is string => Boolean(reference))
      .join('\n'),
  };
  if (input.currencyCode) result.currencyCode = input.currencyCode;
  if (input.issueDate) result.invoiceDate = input.issueDate;
  if (input.installmentDueDate) result.invoiceDateDue = input.installmentDueDate;
  if (input.invoiceNumber) result.ref = input.invoiceNumber;
  return result;
}

/** The party name nodes of an imported Facturae file. */
export interface PartyNameParts {
  readonly name?: string | null;
  readonly firstSurname?: string | null;
  readonly secondSurname?: string | null;
}

/**
 * _import_extract_partner_values (account_move.py:645-656): the full name is
 * the set of the corporate name (or name), first surname and second surname.
 */
export function importPartnerFullName(parts: PartyNameParts): string {
  return [parts.name, parts.firstSurname, parts.secondSurname].filter(Boolean).join(' ');
}

/** The imported partner values, before the ORM creates or retrieves it. */
export interface ImportedPartnerValues {
  readonly name: string;
  readonly vat: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly countryCode: string | null;
}

/** _import_extract_partner_values (account_move.py:645-656). */
export function importPartnerValues(
  input: PartyNameParts & {
    readonly vat?: string | null;
    readonly phone?: string | null;
    readonly mail?: string | null;
    readonly countryCode?: string | null;
  },
): ImportedPartnerValues {
  return {
    name: importPartnerFullName(input),
    vat: input.vat ?? null,
    phone: input.phone ?? null,
    email: input.mail ?? null,
    countryCode: input.countryCode ?? null,
  };
}
