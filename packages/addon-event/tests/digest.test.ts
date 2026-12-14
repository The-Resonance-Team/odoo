import { describe, expect, test } from 'bun:test';

import { extendKpiCustomSettings } from '../index';

// Odoo 20 source: odoo-old/addons/event/models/digest.py (pinned
// 67611077d3ee):18-22 (_get_kpi_custom_settings). No Odoo test covers it.

describe('extendKpiCustomSettings (digest.py:18-22)', () => {
  test('adds the registration action and sequence to the parent settings', () => {
    expect(
      extendKpiCustomSettings({
        kpiAction: { kpi_nbr_of_leads: 'crm.action_lead' },
        kpiModule: { kpi_nbr_of_leads: 'crm' },
        kpiSequence: { kpi_nbr_of_leads: 100 },
        isCrossCompany: new Set(['kpi_nbr_of_leads']),
      }),
    ).toEqual({
      kpiAction: {
        kpi_nbr_of_leads: 'crm.action_lead',
        kpi_nbr_of_registrations: 'event.action_registration',
      },
      kpiModule: { kpi_nbr_of_leads: 'crm' },
      kpiSequence: {
        kpi_nbr_of_leads: 100,
        kpi_nbr_of_registrations: 10500,
      },
      isCrossCompany: new Set(['kpi_nbr_of_leads']),
    });
  });
});
