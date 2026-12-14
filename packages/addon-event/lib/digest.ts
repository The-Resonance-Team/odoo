// Pure port of the event override of digest.digest KPI settings.
// Source: odoo-old/addons/event/models/digest.py (pinned 67611077d3ee):18-22
// The parent settings and their type are `addon-digest`'s (Odoo's event
// depends on digest); the access check and the KPI value query stay in the
// caller.

import type { DigestKpiSettings } from '@odoo/addon-digest';

/**
 * `_get_kpi_custom_settings` (digest.py:18-22): registers the registration
 * action and its KPI order in the settings returned by the parent. Odoo
 * mutates the parent result; a new object is returned here.
 */
export function extendKpiCustomSettings(base: DigestKpiSettings): DigestKpiSettings {
  return {
    ...base,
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
