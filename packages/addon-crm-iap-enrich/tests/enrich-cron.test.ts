import { describe, expect, test } from 'bun:test';

import {
  ENRICH_BATCH_SIZE,
  ENRICH_CRON_INTERVAL_NUMBER,
  ENRICH_CRON_INTERVAL_TYPE,
  ENRICH_HOURS_DELAY,
  ENRICH_LOCK_RESCHEDULE_MINUTES,
  buildEnrichLeadsDomain,
  computeEnrichCutoff,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:27-39 and
// data/ir_cron.xml.

describe('computeEnrichCutoff', () => {
  test('subtracts the default 24 hours from the transaction time', () => {
    const now = new Date('2026-01-02T03:04:05.000Z');
    expect(computeEnrichCutoff(now)).toEqual(new Date('2026-01-01T03:04:05.000Z'));
    expect(ENRICH_HOURS_DELAY).toBe(24);
  });

  test('subtracts a caller delay in hours', () => {
    const now = new Date('2026-01-02T03:04:05.000Z');
    expect(computeEnrichCutoff(now, 1)).toEqual(new Date('2026-01-02T02:04:05.000Z'));
  });

  test('does not mutate the input date', () => {
    const now = new Date('2026-01-02T03:04:05.000Z');
    computeEnrichCutoff(now);
    expect(now.toISOString()).toBe('2026-01-02T03:04:05.000Z');
  });
});

describe('buildEnrichLeadsDomain', () => {
  test('is the source domain, in prefix order', () => {
    const cutoff = new Date('2026-01-01T00:00:00.000Z');
    expect(buildEnrichLeadsDomain(cutoff)).toEqual([
      ['iap_enrich_done', '=', false],
      '|',
      ['probability', '<', 100],
      ['probability', '=', false],
      ['email_from', '!=', false],
      ['reveal_id', '=', false],
      ['create_date', '>', cutoff],
      ['active', '=', true],
    ]);
  });
});

describe('defaults', () => {
  test('come from the method signature and the cron record', () => {
    expect(ENRICH_BATCH_SIZE).toBe(50);
    expect(ENRICH_LOCK_RESCHEDULE_MINUTES).toBe(5);
    expect(ENRICH_CRON_INTERVAL_NUMBER).toBe(24);
    expect(ENRICH_CRON_INTERVAL_TYPE).toBe('hours');
  });
});
