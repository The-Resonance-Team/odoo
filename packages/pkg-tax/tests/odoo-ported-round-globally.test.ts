// The `round_globally` sub-cases of test_taxes_computation.py (see the data files), checked like
// `_assert_sub_test_taxes_computation`: every number is compared after `float_round` at 0.000001
// (an assertion detail of the Odoo test; the differential vectors compare exactly), then the two
// special modes are run on the unit price derived from the totals and must return the same numbers
// and the original price unit.
import { describe, expect, test } from 'bun:test';

import { floatRound } from '@odoo/pkg-currency/float-round';
import { getTaxDetails, type TaxDetails } from '@odoo/pkg-tax';
import { pythonSum } from '@odoo/pkg-tax/python-sum';

import { l10nBeBrCases } from './odoo-ported-round-globally-l10n-be-br.data';
import { l10nInCases } from './odoo-ported-round-globally-l10n-in.data';
import { randomCases } from './odoo-ported-round-globally-random.data';
import type { RoundGloballyCase } from './odoo-ported-round-globally-case';

const ROUNDING = 0.000001;
// Python compares -0.0 == 0.0; `+ 0` turns -0 into 0 for `toEqual`.
const r = (value: number): number => floatRound(value, { precisionRounding: ROUNDING }) + 0;

function expectDetails(details: TaxDetails, c: RoundGloballyCase): void {
  expect(r(details.totalIncluded)).toBe(r(c.expected.totalIncluded));
  expect(r(details.totalExcluded)).toBe(r(c.expected.totalExcluded));
  expect(details.taxesData.map((d) => [r(d.baseAmount), r(d.taxAmount)])).toEqual(
    c.expected.taxesData.map(([base, tax]) => [r(base), r(tax)]),
  );
}

describe('round_globally cases ported from account/tests/test_taxes_computation.py', () => {
  for (const c of [...randomCases, ...l10nInCases, ...l10nBeBrCases]) {
    test(c.name, () => {
      const quantity = c.quantity ?? 1;
      const common = {
        quantity,
        taxes: c.taxes,
        roundingMethod: 'round_globally',
        excludedTaxIds: c.excludedTaxIds,
      } as const;
      const results = getTaxDetails({ ...common, priceUnit: c.priceUnit });
      expectDetails(results, c);

      const skipped = c.excludedSpecialModes ?? [];
      if (!skipped.includes('total_excluded')) {
        const excluded = getTaxDetails({
          ...common,
          priceUnit: results.totalExcluded / quantity,
          specialMode: 'total_excluded',
        });
        expectDetails(excluded, c);
        const delta = pythonSum(
          excluded.taxesData.filter((d) => d.originalPriceInclude).map((d) => d.taxAmount),
        );
        expect(r((excluded.totalExcluded + delta) / quantity)).toBe(r(c.priceUnit));
      }
      if (!skipped.includes('total_included')) {
        const included = getTaxDetails({
          ...common,
          priceUnit: results.totalIncluded / quantity,
          specialMode: 'total_included',
        });
        expectDetails(included, c);
        const delta = pythonSum(
          included.taxesData.filter((d) => !d.originalPriceInclude).map((d) => d.taxAmount),
        );
        expect(r((included.totalIncluded - delta) / quantity)).toBe(r(c.priceUnit));
      }
    });
  }
});
