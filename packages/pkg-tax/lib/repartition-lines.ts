// Selection of the repartition lines of a tax (odoo-old/addons/account/models/account_tax.py):
// `invoice_repartition_line_ids` / `refund_repartition_line_ids`, `_compute_has_negative_factor` (:476-479),
// `get_tax_tags` (:4866) and the default lines of a tax created without any (:460-473).

import type { OpaqueId, RepartitionLineInput, TaxInput } from './types';

/** A repartition line with the `factor` Odoo computes (`_compute_factor`, :5265-5267). */
export interface RepartitionLine {
  /** Null for the default lines of a tax without `repartitionLines`. */
  readonly id: number | null;
  readonly factor: number;
  readonly repartitionType: 'base' | 'tax';
  readonly accountId: OpaqueId | null;
  readonly tagIds: readonly OpaqueId[];
  readonly useInTaxClosing: boolean;
}

type WithLines = Pick<TaxInput, 'repartitionLines'>;

/** `tax.tax_exigibility == 'on_invoice'`, Odoo's default. */
export const isOnInvoice = (tax: Pick<TaxInput, 'taxExigibility'>): boolean =>
  (tax.taxExigibility ?? 'on_invoice') === 'on_invoice';

/**
 * `_get_aml_target_tax_account` (:5274-5283): the transition account of a cash-basis tax, unless the caba
 * tags are forced. The `caba_no_transition_account` context key is not an input (always unset).
 */
export function getAmlTargetTaxAccount(
  rep: Pick<RepartitionLine, 'accountId'>,
  tax: Pick<TaxInput, 'taxExigibility' | 'cashBasisTransitionAccountId'>,
  forceCabaExigibility: boolean,
): OpaqueId | null {
  if (!forceCabaExigibility && tax.taxExigibility === 'on_payment') {
    return tax.cashBasisTransitionAccountId ?? null;
  }
  return rep.accountId;
}

const defaultLine = (repartitionType: 'base' | 'tax'): RepartitionLine => ({
  id: null,
  factor: 100 / 100.0,
  repartitionType,
  accountId: null,
  tagIds: [],
  useInTaxClosing: false,
});

const toLine = (line: RepartitionLineInput): RepartitionLine => ({
  id: line.id,
  factor: line.factorPercent / 100.0,
  repartitionType: line.repartitionType,
  accountId: line.accountId ?? null,
  tagIds: line.tagIds ?? [],
  useInTaxClosing: line.useInTaxClosing ?? false,
});

// `_order = 'document_type, repartition_type, sequence, id'`: within one type, `(sequence, id)`.
const bySequenceThenId = (a: RepartitionLineInput, b: RepartitionLineInput): number =>
  (a.sequence ?? 1) - (b.sequence ?? 1) || a.id - b.id;

/** The lines of one document type and repartition type, in Odoo's order. */
export function repartitionLinesOf(
  tax: WithLines,
  isRefund: boolean,
  repartitionType: 'base' | 'tax',
): readonly RepartitionLine[] {
  if (!tax.repartitionLines) return [defaultLine(repartitionType)];
  const documentType = isRefund ? 'refund' : 'invoice';
  return tax.repartitionLines
    .filter(
      (line) => line.documentType === documentType && line.repartitionType === repartitionType,
    )
    .sort(bySequenceThenId)
    .map(toLine);
}

/** `has_negative_factor`: an invoice tax line has a negative factor (reverse charge). */
export function hasNegativeFactor(tax: WithLines): boolean {
  return repartitionLinesOf(tax, false, 'tax').some((line) => line.factor < 0.0);
}

/** The ordered union of tag ids: the recordset `|` keeps the first position of each tag. */
export function unionTags(...lists: readonly (readonly OpaqueId[])[]): OpaqueId[] {
  const result: OpaqueId[] = [];
  for (const list of lists) {
    for (const tag of list) if (!result.includes(tag)) result.push(tag);
  }
  return result;
}

/** `get_tax_tags`: the tags of the lines of one repartition type, for an invoice or a refund. */
export function getTaxTags(
  tax: WithLines,
  isRefund: boolean,
  repartitionType: 'base' | 'tax',
): OpaqueId[] {
  return unionTags(...repartitionLinesOf(tax, isRefund, repartitionType).map((l) => l.tagIds));
}
