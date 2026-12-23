// Pure port of the Colombia POS order decisions.
//
// Source: odoo-old/addons/l10n_co_pos/models/pos_order.py and
// static/src/app/models/pos_order.js (Odoo 20 @ 67611077d3ee). Recordsets,
// the ORM and the POS objects stay in the caller: these functions decide the
// values the patched methods return.

import { isColombianCountry } from './country';

/**
 * `waitForPushOrder` (static/src/app/models/pos_order.js:8-12): the base
 * answer is kept unless the POS is Colombian, in which case the order is
 * always awaited. Odoo writes
 * `Boolean(result || this.is_colombian_country())`, so a truthy base answer
 * wins and every answer is coerced to a boolean. The base
 * `PosOrder.waitForPushOrder` returns false
 * (point_of_sale/static/src/app/models/pos_order.js:604-606).
 */
export function waitForPushOrder(
  countryCode: string | null | undefined,
  baseValue: unknown = false,
): boolean {
  return Boolean(baseValue || isColombianCountry(countryCode));
}

/** The `account.move` create values `_prepare_invoice_vals` reads and writes. */
export interface CreditDescriptionVals {
  readonly move_type?: string | null;
  readonly reversed_entry_id?: unknown;
  readonly l10n_co_edi_description_code_credit?: string | null;
}

/**
 * `_prepare_invoice_vals` (models/pos_order.py:7-11): when `account.move`
 * has the `l10n_co_edi_description_code_credit` field, a refund that reverses
 * an entry carries the DIAN credit description code, defaulting to '1' when
 * the super values do not already set one. Odoo tests the field with
 * `"field" in model`; the caller passes that test as
 * `hasCreditDescriptionField`. `dict.get(key, '1')` defaults only when the
 * key is absent, so an existing key keeps its value, even a falsy one.
 * Returns a shallow copy and never mutates the input.
 */
export function prepareInvoiceValsForCo<T extends CreditDescriptionVals>(
  moveVals: T,
  hasCreditDescriptionField: boolean,
): T & { readonly l10n_co_edi_description_code_credit?: string | null } {
  const vals = { ...moveVals };
  if (!hasCreditDescriptionField || vals.move_type !== 'out_refund' || !vals.reversed_entry_id) {
    return vals;
  }
  return {
    ...vals,
    l10n_co_edi_description_code_credit:
      'l10n_co_edi_description_code_credit' in vals
        ? vals.l10n_co_edi_description_code_credit
        : '1',
  };
}
