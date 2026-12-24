// Pure port of the JS patch in
// odoo-old/addons/mass_mailing_crm/static/src/components/lead_generation_dropdown/crm_lead_gen_element.js.
//
// The ORM call, action execution and patching of the component prototype stay
// with the caller; these helpers carry the pure decisions.

/** xml id of the mass_mailing module entry in the dropdown. */
export const MASS_MAILING_MODULE_XML_ID = 'base.module_mass_mailing';

/** Model opened by the patched dropdown entry. */
export const MASS_MAILING_MODEL = 'mailing.mailing';

/** MODULE_STATUS.INSTALLED value from @crm/components/.../lead_generation_dropdown. */
export const MODULE_STATUS_INSTALLED = 'installed';

export interface DropdownContentElement {
  readonly moduleXmlId: string;
  [key: string]: unknown;
}

/**
 * Find the dropdown content element for the mass_mailing module, if present.
 */
export function findMailingElement(
  elements: readonly DropdownContentElement[],
): DropdownContentElement | undefined {
  return elements.find((element) => element.moduleXmlId === MASS_MAILING_MODULE_XML_ID);
}

export interface MailTemplateContextInput {
  readonly defaultTeamId?: number | null;
}

/**
 * Build the context passed to action_create_mailing_template_with_leads.
 * default_team_id is forwarded only when present.
 */
export function buildMailTemplateContext(
  input: MailTemplateContextInput,
): Record<string, number> {
  const context: Record<string, number> = {};
  if (input.defaultTeamId) {
    context.default_team_id = input.defaultTeamId;
  }
  return context;
}

/** Property updates applied to the mailing dropdown element. */
export function getMailingElementPatch(): {
  readonly status: string;
  readonly model: string;
} {
  return {
    status: MODULE_STATUS_INSTALLED,
    model: MASS_MAILING_MODEL,
  };
}
