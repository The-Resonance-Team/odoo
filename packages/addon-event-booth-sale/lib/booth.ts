// Pure ports of event_booth_sale's event.booth extensions.
// Source: odoo-old/addons/event_booth_sale/models/event_booth.py (pinned
// 67611077d3ee):
//   _unlink_except_linked_sale_order :26-33
//   _get_booth_multiline_description  :45-49
// action_set_paid (:35-36) is a plain write and action_view_sale_order (:38-43)
// a window action; the pure decision behind the first is planEventBoothUpdate
// (lib/booth-update.ts). The confirmation value merge is event core's
// action_confirm (odoo-old/addons/event_booth/models/event_booth.py:82-84).
// Odoo tests: odoo-old/addons/event_booth_sale/tests/test_event_booth_sale.py.

/** A booth, reduced to what the unlink guard reads. */
export interface LinkedSaleOrderBooth {
  readonly name: string;
  readonly saleOrderId: bigint | null;
}

/**
 * `_unlink_except_linked_sale_order` (event_booth.py:26-33): a booth linked to
 * a sale order cannot be deleted. Returns the UserError message, or null when
 * every booth is unlinked; raising is the caller's.
 */
export function checkBoothUnlink(booths: readonly LinkedSaleOrderBooth[]): string | null {
  const linkedNames = booths
    .filter((booth) => booth.saleOrderId !== null)
    .map((booth) => booth.name);
  if (linkedNames.length === 0) return null;
  return `You can't delete the following booths as they are linked to sales orders: ${linkedNames.join(', ')}`;
}

export interface BoothMultilineDescriptionInput {
  /** event_id.display_name. */
  readonly eventDisplayName: string;
  readonly boothNames: readonly string[];
}

/**
 * `_get_booth_multiline_description` (event_booth.py:45-49): the event display
 * name, then one `- name` line per booth.
 */
export function getBoothMultilineDescription(input: BoothMultilineDescriptionInput): string {
  const boothLines = input.boothNames.map((name) => `- ${name}`).join('\n');
  return `${input.eventDisplayName} : \n${boothLines}`;
}

/**
 * `event.booth.action_confirm` (event core, event_booth.py:82-84) called from
 * registration `action_confirm` (event_booth_sale.py:50-57): the write values
 * are the unavailable state merged with the registration values, which may
 * override it. The write is the caller's.
 */
export function boothConfirmationValues(
  additionalValues: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return { state: 'unavailable', ...additionalValues };
}
