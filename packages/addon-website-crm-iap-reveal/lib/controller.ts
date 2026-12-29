// Pure port of the website form controller hook.
// Source: odoo-old/addons/website_crm_iap_reveal/controllers/website_form.py:13-21

export interface WebsiteFormRevealInput {
  readonly modelName: string;
  readonly remoteAddr: string | null | undefined;
}

/**
 * The reveal_ip injection of ContactController._handle_website_form
 * (website_form.py:14-21): when a crm.lead form is posted, the remote IP is
 * added so a reveal view does not create a duplicate lead. Non-lead forms are
 * unchanged. Odoo sets the value unconditionally for crm.lead, including a
 * falsy remote address.
 */
export function computeRevealIpFormPatch(
  input: WebsiteFormRevealInput,
): { readonly reveal_ip: string | null | undefined } | null {
  if (input.modelName !== 'crm.lead') {
    return null;
  }
  return { reveal_ip: input.remoteAddr };
}
