// Pure port of the stock_landed_costs extension of product.template.
// Source: odoo-old/addons/stock_landed_costs/models/product.py (pinned
// 67611077d3ee): write at lines 21-28.
// The search over account.move.line and the write stay in the caller.

export const PRODUCT_LANDED_COST_USED_MESSAGE =
  'You cannot change the product type or disable landed cost option because the product is used in a journal item.';

export interface ProductTemplateWriteInput {
  /** The write vals. */
  readonly vals: Readonly<Record<string, unknown>>;
  /** product.type. */
  readonly productType: string;
  /** product.landed_cost_ok. */
  readonly landedCostOk: boolean;
  /** account.move.line search_count for this product's variants flagged as landed cost lines. */
  readonly usedInJournalItemCount: number;
}

export type ProductTemplateWritePlan =
  | { readonly kind: 'write'; readonly vals: Record<string, unknown> }
  | {
      readonly kind: 'error';
      readonly message: string;
      readonly vals: Record<string, unknown>;
    };

/**
 * `ProductTemplate.write` (:21-28): when the write changes the type away from
 * service or disables the landed cost flag on a landed cost service product,
 * a product used in a journal item raises a UserError, otherwise the flag is
 * forced false. The raise is the caller's.
 *
 * Odoo loops over the recordset with one shared vals dict and mutates it; a
 * caller that writes several products must reuse the returned vals.
 */
export function planProductTemplateWrite(
  input: ProductTemplateWriteInput,
): ProductTemplateWritePlan {
  const vals: Record<string, unknown> = { ...input.vals };
  const typeChangedAway = 'type' in vals && vals['type'] !== 'service';
  const landedCostDisabled = 'landed_cost_ok' in vals && !vals['landed_cost_ok'];
  if (
    (typeChangedAway || landedCostDisabled) &&
    input.productType === 'service' &&
    input.landedCostOk
  ) {
    if (input.usedInJournalItemCount > 0) {
      return { kind: 'error', message: PRODUCT_LANDED_COST_USED_MESSAGE, vals };
    }
    vals['landed_cost_ok'] = false;
  }
  return { kind: 'write', vals };
}
