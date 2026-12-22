import { describe, expect, test } from 'bun:test';

import { L10N_YT_CHART_MODULE, L10N_YT_MANIFEST, L10N_YT_OWNS_CHART_DATA } from '../index';

// Odoo: l10n_yt has no models/ or data/ directory, and __manifest__.py:10-13
// depends on l10n_fr_account, which owns the chart and the Mayotte fiscal
// position.

describe('l10n_yt chart delegation', () => {
  test('delegates the chart to the declared l10n_fr_account dependency', () => {
    expect(L10N_YT_CHART_MODULE).toBe('l10n_fr_account');
    expect(L10N_YT_MANIFEST.depends).toContain(L10N_YT_CHART_MODULE);
  });

  test('carries no chart data of its own', () => {
    expect(L10N_YT_OWNS_CHART_DATA).toBe(false);
  });
});
