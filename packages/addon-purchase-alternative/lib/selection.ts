// Odoo 20 purchase_alternative selections, domains and literal messages.
// Source: odoo-old/addons/purchase_alternative (pinned 67611077d3ee).

/** Purchase order states still open as an alternative (models/purchase.py:37). */
export const OPEN_ALTERNATIVE_ORDER_STATES = ['draft', 'sent', 'to approve'] as const;

/** Order line states that can no longer be cleared (models/purchase.py:184,199). */
export const LOCKED_ORDER_LINE_STATES = ['cancel', 'purchase'] as const;

/** Display types whose line name is always copied
 * (wizard/purchase_alternative_create.py:97). */
export const NAMED_DISPLAY_TYPES = ['line_section', 'line_subsection', 'line_note'] as const;

/** Context key that bypasses the alternative confirmation wizard
 * (models/purchase.py:32, wizard/purchase_alternative_warning.py:22). */
export const SKIP_ALTERNATIVE_CHECK = 'skip_alternative_check';

export const ALTERNATIVE_WARNING_TITLE = 'What about the alternative Requests for Quotations?';
export const CREATE_ALTERNATIVE_ACTION_NAME = 'Create alternative';
export const COMPARE_LINES_ACTION_NAME = 'Compare Order Lines';
export const ALTERNATIVE_PURCHASE_ORDERS_ACTION_NAME = 'Alternative Purchase Orders';
export const SOME_NOT_CLEARED_TITLE = 'Some not cleared';
export const SOME_NOT_CLEARED_MESSAGE =
  'Some quantities were not cleared because their status is not a RFQ status.';
export const NOTHING_TO_CLEAR_TITLE = 'Nothing to clear';
export const NOTHING_TO_CLEAR_MESSAGE = 'There are no quantities to clear.';

export function isOpenAlternativeState(state: string): boolean {
  return (OPEN_ALTERNATIVE_ORDER_STATES as readonly string[]).includes(state);
}

export function isLockedOrderLineState(state: string): boolean {
  return (LOCKED_ORDER_LINE_STATES as readonly string[]).includes(state);
}

export function hasNamedDisplayType(displayType: string | null | undefined): boolean {
  return displayType != null && (NAMED_DISPLAY_TYPES as readonly string[]).includes(displayType);
}

/** A value inside a structured Odoo domain leaf. */
export type DomainValue = string | number | boolean | readonly (string | number)[];

/** A structured Odoo domain leaf, e.g. `['state', 'in', ['draft', 'sent']]`. */
export type DomainLeaf = readonly DomainValue[];

/**
 * The `alternative_po_ids` domain string of models/purchase.py:27-28, structured:
 * another order, still in an open alternative state.
 */
export function computeAlternativePoDomain(selfId: number): readonly DomainLeaf[] {
  return [
    ['id', '!=', selfId],
    ['state', 'in', [...OPEN_ALTERNATIVE_ORDER_STATES]],
  ];
}
