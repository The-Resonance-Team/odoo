// Shared Odoo selection values for the event_crm ports.
// Source: odoo-old/addons/event_crm/models/event_lead_rule.py (pinned
// 67611077d3ee): lead_creation_basis (:77-81), lead_creation_trigger
// (:82-89) and lead_type (:103-106).

export const LEAD_CREATION_BASIS_VALUES = ['attendee', 'order'] as const;
export type LeadCreationBasis = (typeof LEAD_CREATION_BASIS_VALUES)[number];

export const LEAD_CREATION_TRIGGER_VALUES = ['create', 'confirm', 'done'] as const;
export type LeadCreationTrigger = (typeof LEAD_CREATION_TRIGGER_VALUES)[number];

export const LEAD_TYPE_VALUES = ['lead', 'opportunity'] as const;
export type LeadType = (typeof LEAD_TYPE_VALUES)[number];
