import { describe, expect, test } from 'bun:test';

import { computeProductionCostAccountDefault } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/res_company.py:8-13 and
// odoo-old/odoo/addons/base/models/res_company.py:19-35 (company_default_for).

describe('computeProductionCostAccountDefault (res_company.py:8-13)', () => {
  test('an existing category fallback becomes the company default', () => {
    expect(
      computeProductionCostAccountDefault({
        categoryFallbackAccountId: 5n,
        existingAccountIds: new Set([5n]),
      }),
    ).toBe(5n);
  });

  test('a missing account or no fallback gives an empty many2one', () => {
    expect(
      computeProductionCostAccountDefault({
        categoryFallbackAccountId: 5n,
        existingAccountIds: new Set([6n]),
      }),
    ).toBeNull();
    expect(
      computeProductionCostAccountDefault({
        categoryFallbackAccountId: null,
        existingAccountIds: new Set([6n]),
      }),
    ).toBeNull();
  });
});
