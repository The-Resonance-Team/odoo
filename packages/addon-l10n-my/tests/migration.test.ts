import { describe, expect, test } from 'bun:test';

import { companiesToReloadMyTaxes } from '@odoo/addon-l10n-my';

// l10n_my/migrations/1.1/end-migrate_update_taxes.py:5-9 searches
// chart_template = 'my' ordered by parent_path.
describe('companiesToReloadMyTaxes (migration 1.1)', () => {
  test('keeps MY chart companies and orders them by parent_path', () => {
    const companies = [
      { chartTemplate: 'my', parentPath: '1/4/' },
      { chartTemplate: null, parentPath: '1/' },
      { chartTemplate: 'my', parentPath: '1/2/3/' },
      { chartTemplate: 'vn', parentPath: '1/2/' },
      { chartTemplate: 'my', parentPath: '1/2/' },
    ];
    expect(companiesToReloadMyTaxes(companies).map((c) => c.parentPath)).toEqual([
      '1/2/',
      '1/2/3/',
      '1/4/',
    ]);
  });

  test('does not mutate its input', () => {
    const companies = [
      { chartTemplate: 'my', parentPath: '2/' },
      { chartTemplate: 'my', parentPath: '1/' },
    ];
    companiesToReloadMyTaxes(companies);
    expect(companies.map((c) => c.parentPath)).toEqual(['2/', '1/']);
  });

  test('nothing to do when no company uses the MY chart', () => {
    expect(companiesToReloadMyTaxes([{ chartTemplate: 'us', parentPath: '1/' }])).toEqual([]);
    expect(companiesToReloadMyTaxes([])).toEqual([]);
  });
});
