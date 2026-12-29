// Pure port of Odoo 20 mailing.mailing._compute_use_leads
// (odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:9-10).
//
// Odoo: self.use_leads = self.env.user.has_group('crm.group_use_lead').
// The has_group lookup stays with the caller; this helper is the compute.

/** Compute the use_leads boolean from the caller's group check. */
export function computeUseLeads(hasGroupUseLead: boolean): boolean {
  return Boolean(hasGroupUseLead);
}
