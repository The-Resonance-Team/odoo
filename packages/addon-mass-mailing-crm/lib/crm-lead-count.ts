// Pure port of Odoo 20 mailing.mailing._compute_crm_lead_count
// (odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:12-19).
//
// Odoo reads crm.lead rows grouped by utm_reference; the port keeps the
// grouping/lookup pure and lets the caller perform the read.

/** A mailing reference as Odoo encodes it: "model,id". */
export function buildUtmReference(
  mailingModel: string,
  mailingId: number | bigint | string,
): string {
  return mailingModel + ',' + String(mailingId);
}

/** Build the list of utm_reference keys for a set of mailings. */
export function buildUtmReferences(
  mailings: readonly { readonly model: string; readonly id: number | bigint | string }[],
): string[] {
  return mailings.map((mailing) => buildUtmReference(mailing.model, mailing.id));
}

/**
 * Look up a single mailing's lead count from the grouped read data.
 * leadData maps "model,id" -> count (Odoo's dict(lead_data)).
 */
export function computeCrmLeadCount(
  mailingModel: string,
  mailingId: number | bigint | string,
  leadData: ReadonlyMap<string, number> | Readonly<Record<string, number>>,
): number {
  const key = buildUtmReference(mailingModel, mailingId);
  if (leadData instanceof Map) {
    return leadData.get(key) ?? 0;
  }
  const value = (leadData as Readonly<Record<string, number>>)[key];
  return typeof value === 'number' ? value : 0;
}

/**
 * Map grouped read data onto an array of mailings, returning one count per
 * mailing in input order (Odoo's loop over self).
 */
export function computeCrmLeadCounts(
  mailings: readonly { readonly model: string; readonly id: number | bigint | string }[],
  leadData: ReadonlyMap<string, number> | Readonly<Record<string, number>>,
): number[] {
  return mailings.map((mailing) => computeCrmLeadCount(mailing.model, mailing.id, leadData));
}
