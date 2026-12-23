import { describe, expect, test } from 'bun:test';

import {
  planViesWebhookUpdate,
  VIES_WEBHOOK_TOKEN_MISMATCH,
  viesUninstallPlan,
} from '@odoo/addon-l10n-eu-account-vies';

// Source: l10n_eu_account_vies/controllers/webhook.py and __init__.py
// (Odoo 20 @ 67611077d3ee).

describe('webhook_update_vies (controllers/webhook.py:12-23)', () => {
  test('a verified token plans the superuser search and the status update', () => {
    expect(planViesWebhookUpdate({ verifiedVat: 'BE0477472701', status: 'valid' })).toEqual({
      vat: 'BE0477472701',
      status: 'valid',
      partnerDomain: [['vat', '=', 'BE0477472701']],
    });
  });

  test('an unverified token only logs the warning', () => {
    expect(planViesWebhookUpdate({ verifiedVat: null, status: 'valid' })).toBeNull();
    expect(planViesWebhookUpdate({ verifiedVat: '', status: 'valid' })).toBeNull();
    expect(VIES_WEBHOOK_TOKEN_MISMATCH).toBe('VIES update failed: webhook_token does not match.');
  });
});

describe('uninstall_hook (__init__.py:5-7)', () => {
  test('every company with the VIES check is disabled', () => {
    expect(viesUninstallPlan()).toEqual({
      domain: [['vat_check_vies', '=', true]],
      values: { vat_check_vies: false },
    });
  });
});
