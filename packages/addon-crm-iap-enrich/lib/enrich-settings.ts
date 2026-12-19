// Pure ports of the crm_iap_enrich configuration decisions.
// Source: odoo-old/addons/crm_iap_enrich/models/ (pinned 67611077d3ee)
//   crm_lead.py create            :41-49
//   res_config_settings.py        :10-21

/** The ir.config_parameter key read by create (crm_lead.py:44). */
export const ENRICH_SETTING_PARAM = 'crm.iap.lead.enrich.setting';
/** The fallback when the setting is unset (crm_lead.py:44). */
export const DEFAULT_ENRICH_MODE = 'auto';

/** The res.config.settings selection values (res_config_settings.py:14). */
export type LeadEnrichAuto = 'auto' | 'manual';

/** `get_str('crm.iap.lead.enrich.setting') or 'auto'` (crm_lead.py:44). */
export function computeEnrichMode(setting: string | null | undefined): string {
  return setting || DEFAULT_ENRICH_MODE;
}

export interface TriggerEnrichCronInput {
  /** The stored setting, or null when unset. */
  readonly setting: string | null | undefined;
  readonly cronExists: boolean;
}

/**
 * create (crm_lead.py:44-48): the enrichment cron is triggered only in auto
 * mode and only when the cron record exists.
 */
export function shouldTriggerEnrichCron(input: TriggerEnrichCronInput): boolean {
  return computeEnrichMode(input.setting) === DEFAULT_ENRICH_MODE && input.cronExists;
}

export interface LeadEnrichAutoInput {
  readonly cronExists: boolean;
  readonly cronActive: boolean;
}

/** get_values (res_config_settings.py:13-15): auto when the cron exists and is active. */
export function computeLeadEnrichAuto(input: LeadEnrichAutoInput): LeadEnrichAuto {
  return input.cronExists && input.cronActive ? 'auto' : 'manual';
}

export interface CronActiveUpdateInput extends LeadEnrichAutoInput {
  readonly leadEnrichAuto: string;
}

/**
 * set_values (res_config_settings.py:19-21): the cron's new active value, or
 * null when there is no cron or it already matches the setting. The setting is
 * 'auto' only when it is exactly that string; anything else means manual.
 */
export function computeCronActiveUpdate(input: CronActiveUpdateInput): boolean | null {
  if (!input.cronExists) {
    return null;
  }
  const active = input.leadEnrichAuto === 'auto';
  return input.cronActive === active ? null : active;
}
