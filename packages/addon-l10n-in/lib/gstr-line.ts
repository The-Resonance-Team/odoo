// Shared predicates of the GSTR section classifier
// (l10n_in/models/account_move_line.py:87-321).

import type { GstrLine, GstrMove, GstrTax, GstrTaxTags } from './gstr-types';

export const tagsHave = (
  lineTags: readonly number[],
  categories: readonly (keyof GstrTaxTags)[],
  tags: GstrTaxTags,
): boolean => categories.some((category) => tags[category].some((tag) => lineTags.includes(tag)));

export const allTaxes = (line: GstrLine): readonly GstrTax[] =>
  line.taxLine ? [...line.taxes, line.taxLine] : line.taxes;

export const isReverseChargeTax = (line: GstrLine): boolean =>
  allTaxes(line).some((tax) => tax.reverseCharge);
export const isLutTax = (line: GstrLine): boolean => allTaxes(line).some((tax) => tax.isLut);

export function flattenHierarchy(taxes: readonly GstrTax[]): GstrTax[] {
  const out: GstrTax[] = [];
  const visit = (tax: GstrTax): void => {
    out.push(tax);
    for (const child of tax.children ?? []) visit(child);
  };
  for (const tax of taxes) visit(tax);
  return out;
}

const sameId = (left: number | null, right: number | null): boolean => left === right;

export function transactionType(move: GstrMove): 'intra_state' | 'inter_state' {
  const state = move.isSaleDocument ? move.companyStateId : move.commercialPartnerStateId;
  return sameId(move.placeOfSupplyStateId, state) ? 'intra_state' : 'inter_state';
}

/** The B2CL/B2CS threshold: 1 lakh from 2024-11-01, 2.5 lakh before (account_move_line.py:115). */
export function amountLimit(line: GstrLine): number {
  return !line.invoiceDate || line.invoiceDate >= '2024-11-01' ? 100000 : 250000;
}
