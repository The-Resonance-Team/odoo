// project.project extensions
// (odoo-old/addons/crm_sale_project/models/project_project.py:9-31).

/**
 * default_get (:9-14): when the context carries `default_lead_id`, the
 * project created from a lead is billable (:12-13). `allow_billable` is a
 * sale_project field, so the repo port receives the base defaults as values.
 * Returns a new object; the input is not mutated.
 */
export function computeProjectDefaults<T extends Readonly<Record<string, unknown>>>(
  defaults: T,
  contextDefaultLeadId: bigint | null,
): T & { readonly allow_billable?: true } {
  if (contextDefaultLeadId) {
    return { ...defaults, allow_billable: true };
  }
  return { ...defaults };
}

/**
 * _get_template_default_context_whitelist (:16-21): the super whitelist plus
 * `lead_id`. In Odoo 20 the chain is project's ['allow_milestones']
 * (project_project.py:1401-1405), sale_project's 'allow_billable' and
 * 'from_sale_order_action' (:541-547) and sale_timesheet's 'allow_timesheets'
 * (:296-300); those addons are not dependencies here, so the base is an input.
 */
export function extendTemplateDefaultContextWhitelist(base: readonly string[]): string[] {
  return [...base, 'lead_id'];
}

export interface LeadAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'crm.lead';
  readonly view_mode: 'form';
  /** self.lead_id.id; False (null) for an empty lead. */
  readonly res_id: bigint | null;
  readonly context: { readonly create: false };
}

/** action_view_lead (:23-31): the form action of the linked lead, no create. */
export function computeLeadAction(leadId: bigint | null): LeadAction {
  return {
    type: 'ir.actions.act_window',
    res_model: 'crm.lead',
    view_mode: 'form',
    res_id: leadId,
    context: { create: false },
  };
}
