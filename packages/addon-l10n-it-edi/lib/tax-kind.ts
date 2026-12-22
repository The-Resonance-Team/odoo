// Italian tax kinds: VAT vs withholding vs pension fund, and split payment.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_tax.py
//   _l10n_it_filter_kind           :80-101
//   _onchange_l10n_it_withholding_type :103-107
//   _validate_withholding         :109-120
// and odoo-old/addons/l10n_it/models/account_tax.py:
//   _l10n_it_filter_kind          :50-55
//   _l10n_it_is_split_payment     :57-74
// and account_move.py:237-251 (_l10n_it_edi_exempt_reason_tag_mapping) and
// :616-623 (_l10n_it_edi_is_neg_split_payment).

import type { ItEdiCheck } from './company';

/** The tax fields the kind filters read. */
export interface ItTaxLike {
  readonly amount: number;
  readonly withholdingType?: string | false | null;
  readonly pensionFundType?: string | false | null;
}

export type ItTaxKind = 'vat' | 'withholding' | 'withholding_no_enasarco' | 'pension_fund' | string;

/**
 * _l10n_it_filter_kind (account_tax.py:80-101): withholding taxes have a
 * withholding type; ENASARCO (RT04) is a pension fund for the checks;
 * pension fund taxes have a pension fund type; VAT taxes are the non-negative
 * flattened hierarchy that is neither withholding nor pension fund.
 * `flattened` stands in for flatten_taxes_hierarchy().
 */
export function filterTaxKind<T extends ItTaxLike>(
  taxes: readonly T[],
  kind: ItTaxKind,
  flattened?: readonly T[],
): T[] {
  switch (kind) {
    case 'withholding':
      return taxes.filter((tax) => Boolean(tax.withholdingType));
    case 'withholding_no_enasarco':
      return taxes.filter((tax) => Boolean(tax.withholdingType) && tax.withholdingType !== 'RT04');
    case 'pension_fund':
      return taxes.filter((tax) => Boolean(tax.pensionFundType));
    case 'vat':
      // l10n_it _l10n_it_filter_kind: the flattened hierarchy with amount >= 0.
      return (flattened ?? taxes).filter(
        (tax) => tax.amount >= 0 && !tax.withholdingType && !tax.pensionFundType,
      );
    default:
      return [];
  }
}

/** _onchange_l10n_it_withholding_type (:103-107): a reason without a type is cleared. */
export function onchangeWithholdingType(tax: {
  readonly withholdingType?: string | false | null;
  readonly withholdingReason?: string | false | null;
}): { readonly withholdingReason: string | false } {
  if (tax.withholdingReason && !tax.withholdingType) {
    return { withholdingReason: false };
  }
  return { withholdingReason: tax.withholdingReason || false };
}

export interface ItWithholdingTaxInput {
  readonly name: string;
  readonly amount: number;
  readonly withholdingType?: string | false | null;
  readonly withholdingReason?: string | false | null;
  readonly pensionFundType?: string | false | null;
}

/** _validate_withholding (:109-120): every constraint of a withholding tax. */
export function validateWithholding(tax: ItWithholdingTaxInput): ItEdiCheck {
  if (tax.withholdingType && tax.amount >= 0) {
    return {
      ok: false,
      message: `Tax '${tax.name}' has a withholding type so the amount must be negative.`,
    };
  }
  if (tax.withholdingType && !tax.withholdingReason) {
    return {
      ok: false,
      message: `Tax '${tax.name}' has a withholding type, so the withholding reason must also be specified`,
    };
  }
  if (tax.withholdingReason && !tax.withholdingType) {
    return {
      ok: false,
      message: `Tax '${tax.name}' has a withholding reason, so the withholding type must also be specified`,
    };
  }
  if ((tax.withholdingType === 'RT04') !== (tax.pensionFundType === 'TC07')) {
    return {
      ok: false,
      message: `Tax '${tax.name}' has one of withholding and pension fund types that do not relate to ENASARCO, and one that does.`,
    };
  }
  if (tax.withholdingType === 'RT04' && tax.withholdingReason !== 'ZO') {
    return {
      ok: false,
      message: `Tax '${tax.name}' has withholding type ENASARCO, the withholding reason should be [ZO] - Other reason.`,
    };
  }
  return { ok: true };
}

/**
 * _l10n_it_is_split_payment (l10n_it account_tax.py:57-74): a tax whose base
 * or tax repartition tags intersect the VE38 report tags. The caller resolves
 * the report line tags; no tags or no report line means false.
 */
export function isSplitPaymentTax(
  taxTags: ReadonlySet<string>,
  ve38Tags: ReadonlySet<string> | null,
): boolean {
  if (taxTags.size === 0 || !ve38Tags) return false;
  return [...taxTags].some((tag) => ve38Tags.has(tag));
}

/**
 * _l10n_it_edi_is_neg_split_payment (account_move.py:616-623): a negative
 * tax whose group has a split-payment child.
 */
export function isNegSplitPayment(taxData: {
  readonly tax: ItTaxLike;
  readonly group?: { readonly children: readonly ItTaxLike[] } | null;
  readonly childrenSplitPayment: (tax: ItTaxLike) => boolean;
}): boolean {
  return (
    taxData.tax.amount < 0 &&
    Boolean(taxData.group) &&
    (taxData.group?.children ?? []).some((child) => taxData.childrenSplitPayment(child))
  );
}

/**
 * _l10n_it_edi_exempt_reason_tag_mapping (account_move.py:237-251): the VAT
 * exemption reason to the reverse-charge tax grid tag it implies.
 */
export const EXEMPT_REASON_TAG_MAPPING: Readonly<Record<string, string>> = {
  'N3.2': 'VJ3',
  'N3.3': 'VJ1',
  'N6.1': 'VJ6',
  'N6.2': 'VJ7',
  'N6.3': 'VJ12',
  'N6.4': 'VJ13',
  'N6.5': 'VJ14',
  'N6.6': 'VJ15',
  'N6.7': 'VJ16',
  'N6.8': 'VJ17',
};

/**
 * The tax search decision of _l10n_it_edi_search_tax_for_import
 * (account_move.py:1475-1499): a reverse-charge exemption looks for a
 * negative repartition line carrying the mapped tag, ordered by amount
 * descending; otherwise the exact percentage and exemption reason, keeping
 * taxes whose invoice repartition lines are all positive.
 */
export function searchTaxForImport<
  T extends {
    readonly amount: number;
    readonly exemptReason?: string | false | null;
    readonly repartitionFactors: readonly number[];
    readonly repartitionTagNames?: readonly string[];
  },
>(taxes: readonly T[], percentage: number, exemptReason?: string | false | null): T | undefined {
  const reversedTag = exemptReason ? EXEMPT_REASON_TAG_MAPPING[exemptReason] : undefined;
  let candidates: readonly T[];
  if (!reversedTag) {
    candidates = taxes.filter(
      (tax) =>
        tax.amount === percentage &&
        (tax.exemptReason || false) === (exemptReason || false) &&
        tax.repartitionFactors.every((factor) => factor >= 0),
    );
  } else {
    const tag = reversedTag.toLowerCase();
    candidates = [...taxes]
      .filter((tax) => (tax.repartitionTagNames ?? []).includes(tag))
      .sort((a, b) => b.amount - a.amount)
      .filter((tax) => tax.repartitionFactors.some((factor) => factor < 0));
  }
  return candidates[0];
}
