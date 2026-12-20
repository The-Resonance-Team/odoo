// Italian tax behavior of account.tax in l10n_it, as pure functions.
import type { ItRepartitionBundleRow } from './bundle';

/**
 * One account.tax node for the hierarchy walk. Odoo orders taxes by
 * (sequence, id); id is the database id, so the caller supplies a stable
 * numeric id of its own.
 */
export interface ItTaxNode {
  readonly id: number;
  readonly sequence: number;
  /** Exact decimal text, e.g. '22.0' or '-10.0'. */
  readonly amount: string;
  readonly amountType: string;
  readonly children?: readonly ItTaxNode[];
}

const bySequenceThenId = (a: ItTaxNode, b: ItTaxNode): number =>
  a.sequence - b.sequence || a.id - b.id;

/**
 * account.tax._flatten_taxes_and_sort_them
 * (addons/account/models/account_tax.py:877-903): a group tax contributes its
 * children (sorted), any other tax contributes itself, and the recordset
 * union deduplicates keeping the first occurrence.
 */
export function flattenItTaxHierarchy(taxes: readonly ItTaxNode[]): readonly ItTaxNode[] {
  const flattened = new Map<number, ItTaxNode>();
  for (const tax of [...taxes].sort(bySequenceThenId)) {
    const nodes =
      tax.amountType === 'group' ? [...(tax.children ?? [])].sort(bySequenceThenId) : [tax];
    for (const node of nodes) {
      if (!flattened.has(node.id)) flattened.set(node.id, node);
    }
  }
  return [...flattened.values()];
}

/**
 * account.tax._l10n_it_filter_kind (addons/l10n_it/models/account_tax.py:
 * 50-55): kind 'vat' keeps the flattened hierarchy whose amount rounds to a
 * value >= 0 at 2 digits; any other kind is the empty set.
 */
export function itFilterKind(taxes: readonly ItTaxNode[], kind: string): readonly ItTaxNode[] {
  if (kind !== 'vat') return [];
  return flattenItTaxHierarchy(taxes).filter((tax) => amountToCents(tax.amount) >= 0n);
}

export interface ItTaxTagOptions {
  readonly isRefund?: boolean;
  readonly repartitionType: 'base' | 'tax';
}

/**
 * account.tax.get_tax_tags (addons/account/models/account_tax.py:4866-4870):
 * the tag names of the matching repartition lines, deduplicated in line order.
 */
export function itTaxTagNames(
  tax: { readonly repartitionLines: readonly ItRepartitionBundleRow[] },
  options: ItTaxTagOptions,
): readonly string[] {
  const documentType = options.isRefund ? 'refund' : 'invoice';
  const names = new Set<string>();
  for (const line of tax.repartitionLines) {
    if (line.repartitionType !== options.repartitionType) continue;
    if (line.documentType !== documentType) continue;
    for (const tag of line.tagNames) names.add(tag);
  }
  return [...names];
}

export interface ItSplitPaymentInput {
  /** Invoice tags of both repartition types, see itTaxTagNames. */
  readonly taxTagNames: readonly string[];
  /** Tags matched by the VE38 report line, or null when no VE38 line exists. */
  readonly ve38TagNames: readonly string[] | null;
}

/**
 * account.tax._l10n_it_is_split_payment (addons/l10n_it/models/account_tax.py:
 * 57-75): split payment applies when the tax has tags and one of them is a
 * VE38 tag. Without tax tags, or without a VE38 report line, it is false.
 */
export function itIsSplitPayment(input: ItSplitPaymentInput): boolean {
  if (input.taxTagNames.length === 0) return false;
  if (input.ve38TagNames === null) return false;
  const ve38 = new Set(input.ve38TagNames);
  return input.taxTagNames.some((tag) => ve38.has(tag));
}

/**
 * float_compare(amount, 0, precision_digits=2) >= 0 as exact decimal cents.
 * Odoo rounds with HALF-UP (away from zero on ties) after an epsilon
 * correction for IEEE-754 error (odoo/tools/float_utils.py:98-147); the exact
 * decimal reading is the intended value for CSV amounts.
 */
function amountToCents(amount: string): bigint {
  const match = /^\s*([+-]?)(\d+)(?:\.(\d*))?\s*$/.exec(amount);
  if (!match) throw new Error(`not a decimal amount: ${amount}`);
  const sign = match[1] === '-' ? -1n : 1n;
  const fraction = (match[3] ?? '').padEnd(3, '0');
  let cents = BigInt(match[2]) * 100n + BigInt(fraction.slice(0, 2));
  if (Number(fraction[2]) >= 5) cents += 1n;
  return sign * cents;
}
