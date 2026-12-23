// Pure ports of the mrp_product_expiry extension of the expiry confirmation
// wizard. Source: odoo-old/addons/mrp_product_expiry/wizard/confirm_expiry.py
// (pinned 67611077d3ee):
//   _compute_descriptive_fields :14-33
//   confirm_produce            :35-38
//   confirm_workorder          :40-43
// The many2many/many2one fields are storage; the record calls
// (button_mark_done, record_production) and translations stay with the caller.

/** The description to render, as a translation key with its parameters. */
export type ExpiryDescription =
  | { readonly kind: 'multiple-lots' }
  | {
      readonly kind: 'single-lot';
      readonly productName: string | null;
      readonly lotName: string | null;
    };

export interface DescriptiveFields {
  readonly showLots: boolean;
  readonly description: ExpiryDescription;
}

export interface DescriptiveFieldsInput {
  /** production_ids. */
  readonly productionIds: readonly bigint[];
  /** workorder_id; null when unset. */
  readonly workorderId: bigint | null;
  readonly lotIds: readonly bigint[];
  /** lot_ids.product_id.display_name (read only for at most one lot). */
  readonly lotProductDisplayName: string | null;
  /** lot_ids.name. */
  readonly lotName: string | null;
}

/**
 * `_compute_descriptive_fields` (:14-33): from a production or a workorder,
 * the expired lots are listed when there is more than one (`show_lots`),
 * otherwise the single lot's product and name are written in the message.
 * Null delegates to the base wizard compute (no production and no workorder).
 */
export function computeDescriptiveFields(input: DescriptiveFieldsInput): DescriptiveFields | null {
  if (input.productionIds.length === 0 && input.workorderId === null) return null;
  const showLots = input.lotIds.length > 1;
  if (showLots) return { showLots, description: { kind: 'multiple-lots' } };
  return {
    showLots,
    description: {
      kind: 'single-lot',
      productName: input.lotProductDisplayName,
      lotName: input.lotName,
    },
  };
}

/**
 * The context shared by `confirm_produce` (:35-38) and `confirm_workorder`
 * (:40-43): `skip_expired` set and `default_lot_ids` removed so the confirmed
 * lots are not re-seeded. Odoo's `dict.pop` raises on a missing key; the port
 * removes it only when present.
 */
export function computeConfirmContext(
  context: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...context, skip_expired: true };
  delete next.default_lot_ids;
  return next;
}
