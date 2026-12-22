// Pure port of the KSeF bill import of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/models/account_move.py:590-780
//   l10n_pl_edi_get_ksef_bill_vals_from_xml, local helpers:
//     p12_to_tax_xml_id_map   (:592-603)
//     get_tax_amount_from_p12 (:605-612)
//     get_tax_fallback        (:614-630)
//     get_tax                 (:632-636)
//     parse_fa3_bill_xml      (:638-690)
//   _get_edi_decoder (:921-928)
import { findAll, findChild, parseXml, pathText } from './xml';

/** P_12 code to the Polish chart tax xmlid (account_move.py:592-603). */
export const P12_TO_TAX_XML_ID: Readonly<Record<string, string>> = {
  '23': 'vz_kraj_23',
  '8': 'vz_kraj_8',
  '5': 'vz_kraj_5',
  '0 KR': 'vz_kraj_0',
  zw: 'vz_kraj_zw',
  oo: 'vz_stal',
  '0 WDT': 'vz_unia',
  'np II': 'vz_nabu',
  '0 EX': 'vz_imp_tow',
  'np I': 'vz_impu',
};

const ZERO_RATE_CODES: ReadonlySet<string> = new Set([
  '0 KR',
  '0 WDT',
  '0 EX',
  'zw',
  'oo',
  'np I',
  'np II',
]);
const FLOAT_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * get_tax_amount_from_p12 (account_move.py:605-612): the percentage encoded in
 * a P_12 code, 0 for the named zero/exempt codes, undefined when it is not a
 * number (Python float() raises, suppressed by contextlib).
 */
export function taxAmountFromP12(taxName: string): number | undefined {
  if (ZERO_RATE_CODES.has(taxName)) {
    return 0;
  }
  const trimmed = taxName.trim();
  if (!FLOAT_PATTERN.test(trimmed)) {
    return undefined;
  }
  return Number(trimmed);
}

/** The tax xmlid for a P_12 code, when the map has one. */
export function taxXmlIdFromP12(taxName: string): string | undefined {
  return P12_TO_TAX_XML_ID[taxName];
}

function parseDecimal(value: string): { units: bigint; scale: number } {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(value.trim());
  if (!match || (!match[2] && !match[3])) {
    throw new Error(`Not a decimal number: ${value}`);
  }
  const negative = match[1] === '-';
  const fraction = match[3] ?? '';
  const exponent = Number(match[4] ?? 0);
  let units = BigInt((match[2] || '0') + fraction);
  let scale = fraction.length - exponent;
  if (scale < 0) {
    units *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { units: negative ? -units : units, scale };
}

function formatScaled(units: bigint, scale: number): string {
  const negative = units < 0n;
  const digits = (negative ? -units : units).toString().padStart(scale + 1, '0');
  const split = digits.length - scale;
  const text = scale === 0 ? digits : `${digits.slice(0, split)}.${digits.slice(split)}`;
  return negative ? `-${text}` : text;
}

/**
 * Decimal(str(left)) - Decimal(right) as Odoo computes P_10, then back to a
 * float. BigInt keeps the subtraction exact where IEEE doubles would not.
 */
export function decimalSubtract(left: number, right: string): number {
  const first = parseDecimal(String(left));
  const second = parseDecimal(right);
  const scale = Math.max(first.scale, second.scale);
  const units =
    first.units * 10n ** BigInt(scale - first.scale) -
    second.units * 10n ** BigInt(scale - second.scale);
  return Number(formatScaled(units, scale));
}

/** One imported bill line (account_move.py:668-688). */
export interface Fa3BillLine {
  readonly name: string;
  readonly uomName: string;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly taxName: string;
}

/** The values parse_fa3_bill_xml returns (account_move.py:683-690). */
export interface Fa3BillData {
  readonly vendorNip: string | null;
  readonly vendorName: string | null;
  readonly vendorCountry: string | null;
  readonly invoiceDate: string | null;
  readonly invoiceDateDue: string | null;
  readonly invoiceNumber: string | null;
  readonly currencyCode: string | null;
  readonly lines: readonly Fa3BillLine[];
}

/**
 * parse_fa3_bill_xml (account_move.py:638-690): read the vendor, header and
 * lines of an FA(3) bill. The unit price comes from P_9A, else from the gross
 * P_9B with the P_12 rate backed out, else 0; P_10 is then subtracted with
 * decimal arithmetic.
 */
export function parseFa3BillXml(content: Uint8Array | string): Fa3BillData {
  const source = typeof content === 'string' ? content : new TextDecoder().decode(content);
  const root = parseXml(source);
  const invoiceNode = findChild(root, 'Fa');
  const vendorNode = findChild(root, 'Podmiot1');
  if (!invoiceNode || !vendorNode) {
    throw new Error('Not an FA(3) document: Fa and Podmiot1 are required');
  }

  const lines: Fa3BillLine[] = [];
  for (const lineNode of findAll(invoiceNode, 'FaWiersz')) {
    const name = pathText(lineNode, 'P_7') || '/';
    const taxName = pathText(lineNode, 'P_12') || '';
    const netUnitPrice = pathText(lineNode, 'P_9A');
    const grossUnitPrice = pathText(lineNode, 'P_9B');
    let priceUnit = 0;
    if (netUnitPrice) {
      priceUnit = Number(netUnitPrice);
    } else if (grossUnitPrice) {
      const taxAmount = taxAmountFromP12(taxName);
      if (taxAmount === undefined) {
        throw new Error(
          `Tax corresponding to '${taxName}' required to derive the net unit price from gross price during KSeF import could not be interpreted.`,
        );
      }
      priceUnit = Number(grossUnitPrice) * (1 - taxAmount / (100 + taxAmount));
    }
    const discount = pathText(lineNode, 'P_10');
    if (discount) {
      priceUnit = decimalSubtract(priceUnit, discount);
    }
    lines.push({
      name,
      uomName: pathText(lineNode, 'P_8A') || '',
      quantity: Number(pathText(lineNode, 'P_8B') || 0),
      priceUnit,
      taxName,
    });
  }

  return {
    vendorNip: pathText(vendorNode, 'DaneIdentyfikacyjne', 'NIP'),
    vendorName: pathText(vendorNode, 'DaneIdentyfikacyjne', 'Nazwa'),
    vendorCountry: pathText(vendorNode, 'Adres', 'KodKraju'),
    invoiceDate: pathText(invoiceNode, 'P_1'),
    invoiceDateDue: pathText(invoiceNode, 'Platnosc', 'TerminPlatnosci', 'Termin'),
    invoiceNumber: pathText(invoiceNode, 'P_2'),
    currencyCode: pathText(invoiceNode, 'KodWaluty'),
    lines,
  };
}

/** The two VAT values Odoo searches a vendor partner with (account_move.py:697-707). */
export function partnerVatCandidates(nip: string): [string, string] {
  return [nip, `PL${nip}`];
}

/** One ORM domain term; the search itself stays with the caller. */
export type DomainTerm = readonly [string, string, unknown];

/**
 * get_tax_fallback's domain (account_move.py:614-630): purchase percentage
 * taxes without price included, at the given rate, scoped to the company.
 */
export function taxFallbackDomain(
  taxAmount: number,
  companyDomain: readonly DomainTerm[] = [],
): DomainTerm[] {
  return [
    ['type_tax_use', '=', 'purchase'],
    ['amount_type', '=', 'percent'],
    ['price_include', '=', false],
    ['amount', '=', taxAmount],
    ...companyDomain,
  ];
}

/**
 * get_tax_fallback's choice (account_move.py:621-630): the first matching tax,
 * through the fiscal position when one is given and maps something.
 */
export function chooseMappedTax(
  matchingTaxIds: readonly number[],
  mappedTaxIds?: readonly number[] | null,
): number | null {
  if (matchingTaxIds.length === 0) {
    return null;
  }
  if (mappedTaxIds) {
    return mappedTaxIds[0] ?? matchingTaxIds[0];
  }
  return matchingTaxIds[0];
}

/** _get_edi_decoder (:921-928): an XML tree is FA(3) when its KodFormularza says so. */
export function isFa3KsefXml(kodSystemowy: string | null): boolean {
  return kodSystemowy === 'FA (3)';
}
