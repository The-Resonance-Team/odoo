// Pure port of digest.digest KPI settings for event registrations.
// Source: odoo-old/addons/event/models/digest.py (pinned 67611077d3ee):18-22
// The access check and the KPI value query stay in the caller.

export interface DigestKpiSettings {
  readonly kpiAction: Readonly<Record<string, string>>;
  readonly kpiSequence: Readonly<Record<string, number>>;
}

/**
 * `_get_kpi_custom_settings` (digest.py:18-22): registers the registration
 * action and its KPI order in the settings returned by the parent. Odoo
 * mutates the parent result; a new object is returned here.
 */
export function getKpiCustomSettings(base: DigestKpiSettings): DigestKpiSettings {
  return {
    kpiAction: {
      ...base.kpiAction,
      kpi_nbr_of_registrations: 'event.action_registration',
    },
    kpiSequence: {
      ...base.kpiSequence,
      kpi_nbr_of_registrations: 10500,
    },
  };
}
