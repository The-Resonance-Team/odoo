// Pure port of the Polish tax-tag amount helpers of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/models/account_move.py:137-297
//   _l10n_pl_edi_get_xml_values, local helpers:
//     get_tag_names            (:155-156)
//     get_amounts_from_tag     (:158-163)
//     get_amounts_from_tag_in_PLN_currency (:165-168)
//     get_base_amounts_from_tag (:170-175)
//     get_base_amount_reverse_charge (:177-178)
//     get_base_amount_outside_country (:180-185)
//     compute_p_12             (:186-222)
//     tax_summary_vals         (:250-258)
//   direction_sign: odoo-old/addons/account/models/account_move.py:1196-1201
import { floatRepr } from '@odoo/pkg-tax';

/** One account.move.line, reduced to the fields the tag helpers read. */
export interface TaggedMoveLine {
  /**
   * Tax tag names as account.account.tag._get_tax_tags resolves them
   * (sign stripped, en_US name). Odoo matches the tag recordset by name.
   */
  readonly tagNames: readonly string[];
  /** account.tax ids on the line; only their presence is read. */
  readonly taxIds: readonly unknown[];
  readonly amountCurrency: number;
  readonly priceSubtotal: number;
  /** Balance in company currency, for the PLN conversion rate. */
  readonly balance: number;
}

/** One entry of account.move.tax_totals.groups_by_subtotal. */
export interface TaxGroupSummary {
  readonly taxGroupAmountType: string;
  readonly taxGroupAmount: number;
  readonly taxGroupBaseAmount: number;
}

export interface TaxSummaryValue {
  readonly net: string;
  readonly tax: string;
}

/** get_tag_names (account_move.py:155-156): strip the leading +/- of a tag name. */
export function normalizeTagName(name: string | null | undefined): string {
  return (name ?? '').replace(/^[+-]/, '');
}

/**
 * compute_p_12 (account_move.py:186-222): the KSeF tax rate code of a line from
 * its tag names, in the documented priority order; no tag means exempt.
 */
export function p12TaxCode(tagNames: Iterable<string>): string {
  const tags = new Set(tagNames);
  if (tags.has('K_21')) return '0 WDT';
  if (tags.has('K_22')) return '0 EX';
  if (tags.has('K_31')) return 'oo';
  if (tags.has('K_12')) return 'np II';
  if (tags.has('K_11') || [...tags].some((tag) => tag.includes('OSS'))) return 'np I';
  if (tags.has('K_10')) return 'zw';
  if (tags.has('K_13')) return '0 KR';
  if (tags.has('K_19')) return '23';
  if (tags.has('K_17')) return '8';
  if (tags.has('K_15')) return '5';
  return 'zw';
}

/** direction_sign (account_move.py:1196-1201): outbound invoices and entries are positive. */
export function directionSign(moveType: string): 1 | -1 {
  const outbound = moveType === 'out_invoice' || moveType === 'out_refund';
  return moveType === 'entry' || outbound ? 1 : -1;
}

function selectedLines(lines: readonly TaggedMoveLine[], tag: string): TaggedMoveLine[] {
  let selected = lines.filter((line) => line.tagNames.includes(tag));
  if (tag.includes('OSS')) {
    selected = selected.filter((line) =>
      tag.includes('Base') ? line.taxIds.length > 0 : line.taxIds.length === 0,
    );
  }
  return selected;
}

// JS distinguishes -0 from 0; Python's sum of nothing is the integer 0.
function zeroSafe(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * get_amounts_from_tag (account_move.py:158-163): minus the amount_currency of
 * the lines carrying the tag; OSS lines are split by whether they have a tax.
 */
export function amountsFromTag(lines: readonly TaggedMoveLine[], tag: string): number {
  return zeroSafe(-selectedLines(lines, tag).reduce((sum, line) => sum + line.amountCurrency, 0));
}

/**
 * get_amounts_from_tag_in_PLN_currency (account_move.py:165-168): the tag amount
 * times the rate of the largest-balance invoice line when the invoice is not in
 * PLN. Odoo divides by amount_currency as-is; a zero there raises in Python, and
 * this port throws instead of returning Infinity.
 */
export function amountsFromTagInPlnCurrency(
  lines: readonly TaggedMoveLine[],
  tag: string,
  invoiceLines: readonly { readonly balance: number; readonly amountCurrency: number }[],
  currencyIsPln: boolean,
): number {
  const conversionLine = [...invoiceLines].sort(
    (left, right) => Math.abs(right.balance) - Math.abs(left.balance),
  )[0];
  let conversionRate = 1;
  if (!currencyIsPln && conversionLine) {
    if (conversionLine.amountCurrency === 0) {
      throw new Error(
        'The conversion line has no amount in the invoice currency (division by zero).',
      );
    }
    conversionRate = Math.abs(conversionLine.balance / conversionLine.amountCurrency);
  }
  return amountsFromTag(lines, tag) * conversionRate;
}

/**
 * get_base_amounts_from_tag (account_move.py:170-175): minus direction_sign
 * times the price_subtotal of the lines carrying the tag; OSS lines are split
 * like the amount helper.
 */
export function baseAmountsFromTag(
  lines: readonly TaggedMoveLine[],
  tag: string,
  sign: 1 | -1,
): number {
  return zeroSafe(
    -sign * selectedLines(lines, tag).reduce((sum, line) => sum + line.priceSubtotal, 0),
  );
}

/** get_base_amount_reverse_charge (account_move.py:177-178): the K_31 base. */
export function baseAmountReverseCharge(lines: readonly TaggedMoveLine[], sign: 1 | -1): number {
  return baseAmountsFromTag(lines, 'K_31', sign);
}

/**
 * get_base_amount_outside_country (account_move.py:180-185): the K_11 base
 * excluding the amounts already reported under K_12 and OSS.
 */
export function baseAmountOutsideCountry(lines: readonly TaggedMoveLine[], sign: 1 | -1): number {
  const selected = lines.filter(
    (line) =>
      line.tagNames.includes('K_11') &&
      !line.tagNames.includes('K_12') &&
      !line.tagNames.includes('OSS_Base'),
  );
  return zeroSafe(-sign * selected.reduce((sum, line) => sum + line.priceSubtotal, 0));
}

/**
 * tax_summary_vals (account_move.py:250-258): one net/tax pair per tax rate,
 * keyed by the integer tax group amount; a later group with the same rate wins.
 */
export function buildTaxSummary(
  groupsBySubtotal: Readonly<Record<string, readonly TaxGroupSummary[]>>,
): Record<string, TaxSummaryValue> {
  const summary: Record<string, TaxSummaryValue> = {};
  for (const groups of Object.values(groupsBySubtotal)) {
    for (const group of groups) {
      const raw = group.taxGroupAmountType === 'percent' ? group.taxGroupAmount : 0;
      const rate = String(Math.trunc(raw || 0));
      summary[rate] = {
        net: floatRepr(group.taxGroupBaseAmount, 2),
        tax: floatRepr(group.taxGroupAmount, 2),
      };
    }
  }
  return summary;
}
