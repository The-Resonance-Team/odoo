/**
 * ECPay tax-type codes and the invoice tax decisions.
 *
 * The codes come from `account.tax.l10n_tw_edi_tax_type` (1 taxable,
 * 2 zero rate, 3 duty free, 4 special rate) and
 * `l10n_tw_edi_special_tax_type` (account_tax.py:9-38). The decisions are the
 * compute/onchange/constraint on the tax and the tax-type helpers of
 * account.move.
 */

import type { EcpayLineLike } from './ecpay';

/** Tax type, special tax type and zero-rate flag derived from the lines. */
export interface EcpayTaxDetermination {
  /** The tax type, `"9"` for mixed taxes, or false when there is none. */
  readonly taxType: string | false;
  /** Odoo's integer/selection special tax type, or false. */
  readonly specialTaxType: number | false;
  readonly isZeroTaxRate: boolean;
}

/**
 * l10n_tw_edi_ecpay/models/account_tax.py:40-46
 * `_compute_l10n_tw_edi_tax_type`: a TW tax is zero rate at amount 0 and
 * taxable otherwise; a non-TW tax has no ECPay type.
 */
export function computeEcpayTaxType(countryCode: string | false, amount: number): string | false {
  if (countryCode === 'TW') {
    return amount === 0 ? '2' : '1';
  }
  return false;
}

/**
 * account_tax.py:48-52 `_onchange_l10n_tw_edi_tax_type`: the special tax type
 * is only meaningful for duty-free (3) and special-rate (4) taxes.
 */
export function specialTaxTypeOnchange(
  taxType: string | false,
  specialTaxType: string | false,
): string | false {
  if (taxType !== '3' && taxType !== '4') {
    return false;
  }
  return specialTaxType;
}

/**
 * account_tax.py:54-60 `_check_special_tax_type_constrains`.
 *
 * Odoo raises a UserError at the first failing check; the rewrite returns
 * that first message (or null) so the caller raises it.
 */
export function checkTaxTypeConstraint(tax: {
  readonly taxType?: string | false;
  readonly specialTaxType?: string | false;
  readonly amount: number;
}): string | null {
  const specialTaxTypes = ['1', '2', '3', '4', '5', '6', '7'];
  if (tax.taxType === '3' && specialTaxTypes.includes(tax.specialTaxType || '')) {
    return 'Invalid special tax type for Duty free tax type.';
  }
  if ((tax.taxType === '2' || tax.taxType === '3') && tax.amount !== 0) {
    return 'Zero tax rate and Duty free tax type must have a tax amount of 0.';
  }
  return null;
}

/**
 * l10n_tw_edi_ecpay/models/account_move.py:335-369
 * `_l10n_tw_edi_determine_tax_types`.
 *
 * The set of tax types is built from every tax of every line, including a
 * tax with no ECPay type (Odoo's `mapped` keeps False), so `{false}` is a
 * non-empty set and takes the last branch. Branches:
 * - more than one type: `"9"`, special 0, zero rate when `"2"` is present;
 * - only `"4"`: `"4"` and the first tax's special type as an integer;
 * - only `"3"`: `"3"`, special 8 when the first tax is 8, else false;
 * - otherwise: the single type, special 0, zero rate when it is `"2"`.
 */
export function determineTaxTypes(lines: readonly EcpayLineLike[]): EcpayTaxDetermination {
  const taxes = lines.flatMap((line) => line.taxes);
  const taxTypes = new Set<string | false>(taxes.map((tax) => tax.taxType ?? false));

  let taxType: string | false = false;
  let specialTaxType: number | false = false;
  let isZeroTaxRate = false;

  if (taxTypes.size > 0) {
    if (taxTypes.size > 1) {
      taxType = '9';
      specialTaxType = 0;
      isZeroTaxRate = taxTypes.has('2');
    } else if (taxTypes.has('4')) {
      taxType = '4';
      const firstSpecial = taxes[0]?.specialTaxType ?? false;
      specialTaxType = firstSpecial === false ? 0 : Number(firstSpecial);
    } else if (taxTypes.has('3')) {
      taxType = '3';
      specialTaxType = taxes[0]?.specialTaxType === '8' ? 8 : false;
    } else {
      taxType = taxTypes.values().next().value ?? false;
      specialTaxType = 0;
      isZeroTaxRate = taxTypes.has('2');
    }
  }

  return { taxType, specialTaxType, isZeroTaxRate };
}

/**
 * account_move.py:242-249 `_compute_l10n_tw_edi_invoice_type`: invoice type
 * 08 for duty free with a special type, and for special-rate tax; 07
 * otherwise.
 */
export function invoiceTypeFromTaxTypes(
  taxType: string | false,
  specialTaxType: number | string | false,
): '07' | '08' {
  if (taxType === '3') {
    return specialTaxType ? '08' : '07';
  }
  return taxType !== '4' ? '07' : '08';
}

/**
 * account_move.py:251-255 `_compute_l10n_tw_edi_is_zero_tax_rate`: the
 * derived flag, but only when the move has at least one line tax (Odoo tests
 * `move.invoice_line_ids.tax_ids`, not the product lines).
 */
export function isZeroTaxRateFor(
  determination: EcpayTaxDetermination,
  hasAnyLineTaxes: boolean,
): boolean {
  return hasAnyLineTaxes ? determination.isZeroTaxRate : false;
}

/**
 * account_move.py:269-333 `_l10n_tw_edi_check_tax_type_on_invoice_lines`.
 *
 * `lines` are the product invoice lines (`display_type == "product"`); the
 * caller filters them as Odoo does. Every message is Odoo's, in Odoo's order.
 *
 * One ordering nuance: Odoo reads `next(iter(special_tax_types_3))`, and a
 * Python set has no insertion order. The rewrite's Set keeps the first tax's
 * value, which only differs when the set has several entries - a case that
 * already produced the previous error.
 */
export function checkTaxTypeOnInvoiceLines(lines: readonly EcpayLineLike[]): string[] {
  const errors: string[] = [];
  const taxes = lines.flatMap((line) => line.taxes);

  if (lines.some((line) => line.taxes.length === 0 || line.taxes.length > 1)) {
    errors.push('Invoice lines without taxes or more than one tax are not allowed.');
  }

  if (new Set(taxes.map((tax) => tax.priceInclude ?? false)).size > 1) {
    errors.push('Invoice lines with different tax include/exclude are not allowed.');
  }

  const taxTypes = new Set<string | false>(taxes.map((tax) => tax.taxType ?? false));
  if (taxTypes.size > 0) {
    if (taxTypes.has('4') && taxTypes.size > 1) {
      errors.push('Special tax type cannot be mixed with other tax types.');
    }

    const specialTaxTypes4 = new Set<string | false>(
      taxes.filter((tax) => tax.taxType === '4').map((tax) => tax.specialTaxType ?? false),
    );
    if (taxTypes.has('4') && specialTaxTypes4.size > 1) {
      errors.push('Special tax type cannot be mixed with other special tax types.');
    }

    const specialTaxTypes3 = new Set<string | false>(
      taxes.filter((tax) => tax.taxType === '3').map((tax) => tax.specialTaxType ?? false),
    );
    if (taxTypes.has('3') && specialTaxTypes3.size > 1) {
      errors.push(
        'Duty free with special tax type cannot be mixed with duty free without special tax type or having more than one special tax type.',
      );
    }

    if (taxTypes.has('3') && specialTaxTypes3.values().next().value === '8' && taxTypes.size > 1) {
      errors.push('Duty free with special tax type cannot be mixed with other tax types.');
    }

    const taxType1Rates = taxes.filter((tax) => tax.taxType === '1').map((tax) => tax.amount);
    if (taxTypes.has('1') && taxType1Rates.some((rate) => rate !== 5)) {
      errors.push('Amount for Taxable tax type must be 5%.');
    }
  } else {
    errors.push(
      'Please fill in the tax on the invoice lines and select the Ecpay tax type for taxes.',
    );
  }

  return errors;
}
