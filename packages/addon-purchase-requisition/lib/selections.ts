// Selection maps, defaults and action targets of purchase.requisition and
// purchase.requisition.line
// (odoo-old/addons/purchase_requisition/models/purchase_requisition.py:21-23,
// 34-42, 170-179). Labels are English: translation (Odoo `_`) is the
// caller's.

export const REQUISITION_TYPES = {
  blanket_order: 'Blanket Order',
  purchase_template: 'Purchase Template',
} as const;

export type RequisitionType = keyof typeof REQUISITION_TYPES;

export const DEFAULT_REQUISITION_TYPE: RequisitionType = 'blanket_order';

export const REQUISITION_STATES = {
  draft: 'Draft',
  confirmed: 'Confirmed',
  done: 'Closed',
  cancel: 'Cancelled',
} as const;

export type RequisitionState = keyof typeof REQUISITION_STATES;

export const DEFAULT_REQUISITION_STATE: RequisitionState = 'draft';

/** The state each button action assigns (action_confirm, action_draft, action_done, action_cancel). */
export const REQUISITION_ACTION_STATES = {
  confirm: 'confirmed',
  draft: 'draft',
  done: 'done',
  cancel: 'cancel',
} as const satisfies Record<string, RequisitionState>;

export type RequisitionAction = keyof typeof REQUISITION_ACTION_STATES;

export function computeRequisitionState(action: RequisitionAction): RequisitionState {
  return REQUISITION_ACTION_STATES[action];
}

export const REQUISITION_LINE_DISPLAY_TYPES = {
  line_section: 'Section',
  line_subsection: 'Subsection',
  line_note: 'Note',
} as const;

export type RequisitionLineDisplayType = keyof typeof REQUISITION_LINE_DISPLAY_TYPES;

export const DEFAULT_REQUISITION_LINE_SEQUENCE = 10;
