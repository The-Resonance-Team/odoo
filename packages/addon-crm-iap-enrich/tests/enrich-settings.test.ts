import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_ENRICH_MODE,
  ENRICH_SETTING_PARAM,
  computeCronActiveUpdate,
  computeEnrichMode,
  computeLeadEnrichAuto,
  shouldTriggerEnrichCron,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:41-49 and
// res_config_settings.py:10-21, with tests/test_lead_enrich.py
// test_lead_enrich_auto_setting.

describe('computeEnrichMode', () => {
  test('an unset or empty setting falls back to auto', () => {
    expect(computeEnrichMode(null)).toBe('auto');
    expect(computeEnrichMode(undefined)).toBe('auto');
    expect(computeEnrichMode('')).toBe('auto');
    expect(DEFAULT_ENRICH_MODE).toBe('auto');
    expect(ENRICH_SETTING_PARAM).toBe('crm.iap.lead.enrich.setting');
  });

  test('a stored setting is kept', () => {
    expect(computeEnrichMode('manual')).toBe('manual');
    expect(computeEnrichMode('auto')).toBe('auto');
  });
});

describe('shouldTriggerEnrichCron', () => {
  test('triggers only in auto mode with an existing cron', () => {
    expect(shouldTriggerEnrichCron({ setting: null, cronExists: true })).toBe(true);
    expect(shouldTriggerEnrichCron({ setting: 'auto', cronExists: true })).toBe(true);
    expect(shouldTriggerEnrichCron({ setting: 'manual', cronExists: true })).toBe(false);
    expect(shouldTriggerEnrichCron({ setting: 'auto', cronExists: false })).toBe(false);
  });
});

describe('computeLeadEnrichAuto', () => {
  test('is auto only when the cron exists and is active', () => {
    expect(computeLeadEnrichAuto({ cronExists: true, cronActive: true })).toBe('auto');
    expect(computeLeadEnrichAuto({ cronExists: true, cronActive: false })).toBe('manual');
    expect(computeLeadEnrichAuto({ cronExists: false, cronActive: false })).toBe('manual');
  });
});

describe('computeCronActiveUpdate', () => {
  test('test_lead_enrich_auto_setting: manual deactivates, auto activates', () => {
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: true, leadEnrichAuto: 'manual' }),
    ).toBe(false);
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: false, leadEnrichAuto: 'auto' }),
    ).toBe(true);
  });

  test('no write when the cron already matches or does not exist', () => {
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: true, leadEnrichAuto: 'auto' }),
    ).toBeNull();
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: false, leadEnrichAuto: 'manual' }),
    ).toBeNull();
    expect(
      computeCronActiveUpdate({ cronExists: false, cronActive: false, leadEnrichAuto: 'auto' }),
    ).toBeNull();
  });

  test('any value other than auto means manual', () => {
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: true, leadEnrichAuto: 'other' }),
    ).toBe(false);
    expect(
      computeCronActiveUpdate({ cronExists: true, cronActive: false, leadEnrichAuto: 'other' }),
    ).toBeNull();
  });
});
