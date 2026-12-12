import { describe, expect, test } from 'bun:test';

import { getKpiCustomSettings } from '../index';

// Odoo 20 source: odoo-old/addons/event/models/digest.py (pinned
// 67611077d3ee):18-22 (_get_kpi_custom_settings). No Odoo test covers it.

describe('getKpiCustomSettings (digest.py:18-22)', () => {
  test('adds the registration action and sequence to the parent settings', () => {
    expect(
      getKpiCustomSettings({
        kpiAction: { kpi_nbr_of_leads: 'crm.action_lead' },
        kpiSequence: { kpi_nbr_of_leads: 100 },
      }),
    ).toEqual({
      kpiAction: {
        kpi_nbr_of_leads: 'crm.action_lead',
        kpi_nbr_of_registrations: 'event.action_registration',
      },
      kpiSequence: {
        kpi_nbr_of_leads: 100,
        kpi_nbr_of_registrations: 10500,
      },
    });
  });
});
