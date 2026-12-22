// Pure port of the DDT values on `account.move`: the computed DDT set, the
// linked-deliveries action and the FatturaPA template values.
// Source: odoo-old/addons/l10n_it_stock_ddt/models/account_invoice.py
// (Odoo 20 @ 67611077d3ee). The computed fields, the window action execution
// and the QWeb rendering stay in the caller.

import { getDdtValues, type DdtValues, type DdtValuesInput } from './ddt-links';

/** `_get_ddt_values` input plus the company's fiscal country. */
export interface DdtIdsInput extends DdtValuesInput {
  /** `company_id.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null;
}

export interface DdtIdsResult {
  readonly ddtIds: readonly number[];
  readonly ddtCount: number;
}

/**
 * `_compute_ddt_ids` (account_invoice.py:83-95) for one invoice: only an
 * Italian customer invoice links DDTs; every other invoice gets none. The ids
 * are the keys of the FIFO map; Odoo unions them into a recordset, which
 * reorders by stock.picking `_order` (the set and count are the same).
 */
export function computeDdtIds(input: DdtIdsInput): DdtIdsResult {
  if (input.moveType !== 'out_invoice' || input.fiscalCountryCode !== 'IT') {
    return { ddtIds: [], ddtCount: 0 };
  }
  const ddtIds = [...getDdtValues(input).keys()];
  return { ddtIds, ddtCount: ddtIds.length };
}

/** An Odoo search domain: `(field, operator, value)` triples. */
export type DdtActionDomain = readonly (readonly [
  field: string,
  operator: string,
  value: unknown,
])[];

/** The window action `get_linked_ddts` returns, with Odoo's payload keys. */
export interface DdtWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly view_mode: string;
  readonly name: string;
  readonly res_model: string;
  readonly domain: DdtActionDomain;
}

/**
 * `get_linked_ddts` (account_invoice.py:97-105): open the linked deliveries.
 * The name is Odoo's English source string, untranslated.
 */
export function linkedDdtsAction(ddtIds: readonly number[]): DdtWindowAction {
  return {
    type: 'ir.actions.act_window',
    view_mode: 'list,form',
    name: 'Linked deliveries',
    res_model: 'stock.picking',
    domain: [['id', 'in', ddtIds]],
  };
}

/**
 * `_l10n_it_edi_get_values` (account_invoice.py:107-110): the base template
 * values plus `ddt_dict`, the FIFO picking map the FatturaPA template reads.
 * The base object is not mutated.
 */
export function ediTemplateValues<T extends Record<string, unknown>>(
  templateValues: T,
  ddtDict: ReadonlyMap<number, readonly number[]>,
): T & { ddt_dict: ReadonlyMap<number, readonly number[]> } {
  return { ...templateValues, ddt_dict: ddtDict };
}

/** Re-exported for callers that only need the FIFO map type. */
export type { DdtValues };
