// project.template.create.wizard extensions
// (odoo-old/addons/crm_sale_project/wizard/project_template_create_wizard.py:7-46).
//
// The partner assignment is @odoo/addon-crm's computePartnerAssignment, the
// port of crm.lead._handle_partner_assignment. The wizard writes, the project
// create and the view action are the caller's.

import { computePartnerAssignment } from '@odoo/addon-crm';

/** The customer_action selection (:7-11). Labels are English only. */
export const CUSTOMER_ACTIONS = [
  { value: 'create', label: 'Create a new customer' },
  { value: 'exist', label: 'Link to an existing customer' },
  { value: 'nothing', label: 'Do not link to a customer' },
] as const;

export type CustomerAction = (typeof CUSTOMER_ACTIONS)[number]['value'];

/** The customer_action default (:11). */
export const DEFAULT_CUSTOMER_ACTION: CustomerAction = 'create';

/**
 * _compute_customer_action_visibility (:14-16): `not bool(context
 * default_partner_id)`. The partner id null stands for Odoo's False.
 */
export function isCustomerActionVisible(contextDefaultPartnerId: bigint | null): boolean {
  return contextDefaultPartnerId === null;
}

export interface TemplateViewContextInput {
  /** self.env.context.get('default_lead_id'). */
  readonly leadId: bigint | null;
  /** self.env.context.get('default_partner_id'). */
  readonly partnerId: bigint | null;
}

/**
 * action_open_template_view (:18-24): when the context has a lead, the
 * wizard action context gets `default_lead_id` and `default_partner_id`
 * back (:21-23); without a lead the action context is unchanged. The port
 * returns a new context object.
 */
export function mergeTemplateViewContext<T extends Readonly<Record<string, unknown>>>(
  actionContext: T,
  input: TemplateViewContextInput,
): T & { readonly default_lead_id?: bigint; readonly default_partner_id?: bigint | null } {
  if (!input.leadId) {
    return { ...actionContext };
  }
  return {
    ...actionContext,
    default_lead_id: input.leadId,
    default_partner_id: input.partnerId,
  };
}

export interface CustomerActionInput {
  readonly customerAction: CustomerAction;
  /** The lead's partner before the action. */
  readonly leadPartnerId: bigint | null;
  /** self.partner_id.id of the wizard (the chosen customer for 'exist'). */
  readonly wizardPartnerId: bigint | null;
  /** The partner _create_customer() would create, resolved by the caller. */
  readonly createdPartnerId: bigint | null;
}

export interface CustomerActionPlan {
  /** The partner the wizard keeps for the project values. */
  readonly wizardPartnerId: bigint | null;
  /** The partner written on the lead; null when the lead is not written. */
  readonly leadPartnerId: bigint | null;
}

/**
 * action_create_project_from_lead partner branches (:31-35): 'create' assigns
 * a missing partner on the lead (creating one) and copies the lead partner to
 * the wizard; 'exist' forces the wizard partner on the lead; 'nothing' leaves
 * both untouched. The writes are the caller's.
 */
export function planCustomerAction(input: CustomerActionInput): CustomerActionPlan {
  if (input.customerAction === 'create') {
    const assignedPartnerId = computePartnerAssignment({
      leadPartnerId: input.leadPartnerId,
      forcePartnerId: null,
      createMissing: true,
      createdPartnerId: input.createdPartnerId,
    });
    return { wizardPartnerId: assignedPartnerId, leadPartnerId: assignedPartnerId };
  }
  if (input.customerAction === 'exist') {
    return {
      wizardPartnerId: input.wizardPartnerId,
      leadPartnerId: computePartnerAssignment({
        leadPartnerId: input.leadPartnerId,
        forcePartnerId: input.wizardPartnerId,
        createMissing: false,
        createdPartnerId: null,
      }),
    };
  }
  return { wizardPartnerId: input.wizardPartnerId, leadPartnerId: null };
}

export interface ProjectCreationInput {
  readonly templateId: bigint | null;
  /** self.name of the wizard. */
  readonly name: string;
  readonly partnerId: bigint | null;
  /** lead.company_id.id. */
  readonly companyId: bigint | null;
}

export type ProjectCreationPlan =
  | { readonly kind: 'template'; readonly templateId: bigint }
  | {
      readonly kind: 'direct';
      readonly values: {
        readonly name: string;
        readonly partnerId: bigint | null;
        readonly companyId: bigint | null;
      };
    };

/**
 * The project branch of action_create_project_from_lead (:37-45): with a
 * template the project is created from it; otherwise the direct values are the
 * wizard name, the partner and the lead company (:40-44). The create and the
 * task view action are the caller's.
 */
export function planProjectCreation(input: ProjectCreationInput): ProjectCreationPlan {
  if (input.templateId) {
    return { kind: 'template', templateId: input.templateId };
  }
  return {
    kind: 'direct',
    values: { name: input.name, partnerId: input.partnerId, companyId: input.companyId },
  };
}
