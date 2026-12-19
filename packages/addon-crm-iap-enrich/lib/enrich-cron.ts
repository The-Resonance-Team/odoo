// Pure port of the crm.lead enrichment cron query and its defaults.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :27-39 and odoo-old/addons/crm_iap_enrich/data/ir_cron.xml.
// `env.cr.now()` is a plain Date supplied by the caller.

/** `enrich_hours_delay=24` (crm_lead.py:28). */
export const ENRICH_HOURS_DELAY = 24;
/** `batch_size=50` (crm_lead.py:28). */
export const ENRICH_BATCH_SIZE = 50;
/** The cron reschedule delay when a batch is locked (crm_lead.py:118). */
export const ENRICH_LOCK_RESCHEDULE_MINUTES = 5;
/** ir_cron.xml: interval_number 24, interval_type hours. */
export const ENRICH_CRON_INTERVAL_NUMBER = 24;
export const ENRICH_CRON_INTERVAL_TYPE = 'hours';

const MILLISECONDS_PER_HOUR = 3_600_000;

/** A leaf of an Odoo domain, e.g. `['probability', '<', 100]`. */
export type EnrichDomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain in prefix notation: operators and leaves, in source order. */
export type EnrichDomain = ReadonlyArray<string | EnrichDomainLeaf>;

/**
 * `timeDelta = env.cr.now() - datetime.timedelta(hours=enrich_hours_delay)`
 * (crm_lead.py:29): the cutoff instant, `enrich_hours_delay` hours before now.
 */
export function computeEnrichCutoff(
  now: Date,
  enrichHoursDelay: number = ENRICH_HOURS_DELAY,
): Date {
  return new Date(now.getTime() - enrichHoursDelay * MILLISECONDS_PER_HOUR);
}

/**
 * The search domain of `_iap_enrich_leads_cron` (crm_lead.py:31-38): leads not
 * yet enriched, not won (probability below 100 or unset), with an email, no
 * reveal id, created after the cutoff and still active. Prefix notation and
 * order are the source's; Odoo `False` is the JS `false` leaf value.
 */
export function buildEnrichLeadsDomain(cutoff: Date): EnrichDomain {
  return [
    ['iap_enrich_done', '=', false],
    '|',
    ['probability', '<', 100],
    ['probability', '=', false],
    ['email_from', '!=', false],
    ['reveal_id', '=', false],
    ['create_date', '>', cutoff],
    ['active', '=', true],
  ];
}
