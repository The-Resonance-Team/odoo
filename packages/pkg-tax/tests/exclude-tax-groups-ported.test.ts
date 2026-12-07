// Port of account/tests/test_taxes_tax_totals_summary.py::test_cash_rounding_with_excluded_tax_groups (:1699).
// This is not a full Odoo execution: fixtures/extract-excluded-tax-groups-case.py runs the pinned test
// method's Python source against a TestTaxCommon stand-in (no database, no ORM) that records the document
// it builds, the expected values the test asserts and the excluded tax group ids - the test's own literals
// (fixtures/excluded-tax-groups-ported.json). The tax amounts are recomputed here with the pkg-tax
// pipeline, the excluded tax groups are removed with excludeTaxGroupsFromTaxTotalsSummary, and the result
// is compared like Odoo's _assert_tax_totals_summary (tax-totals-ported-compare). The oracle for the
// exclusion method itself is separate: exclude-tax-groups.test.ts compares against
// fixtures/exclude-tax-groups-oracle.json, the pinned method's own outputs on real captured summaries.
// The test does not set the rounding method, so it runs with the company default, round_globally
// (company.py:135).
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  computeBaseLinesTaxDetails,
  excludeTaxGroupsFromTaxTotalsSummary,
  getTaxTotalsSummary,
  type BaseLineInput,
  type CashRoundingInput,
  type CompanyInput,
} from '@odoo/pkg-tax';

import { compareSummary, type Scenario } from './tax-totals-ported-compare';

const scenario = JSON.parse(
  readFileSync(join(import.meta.dir, 'fixtures', 'excluded-tax-groups-ported.json'), 'utf8'),
) as Scenario & {
  source: string;
  excludedTaxGroupIds: number[];
  standInDefaultRoundingMethod: string;
};

function run(roundingMethod?: Scenario['companyRoundingMethod']): string[] {
  const company: CompanyInput = {
    currency: scenario.companyCurrency,
    taxCalculationRoundingMethod: roundingMethod ?? scenario.companyRoundingMethod,
  };
  const lines = computeBaseLinesTaxDetails(
    scenario.lines.map(
      (line, id) =>
        ({
          id,
          priceUnit: line.priceUnit,
          quantity: line.quantity,
          discount: line.discount,
          taxes: line.taxes,
          currency: scenario.currency,
          rate: scenario.rate,
        }) as BaseLineInput,
    ),
    company,
  );
  const summary = getTaxTotalsSummary(
    lines,
    scenario.currency,
    company,
    scenario.cashRounding as CashRoundingInput | null,
  );
  const excluded = excludeTaxGroupsFromTaxTotalsSummary(summary, scenario.excludedTaxGroupIds);
  return compareSummary(scenario, excluded);
}

describe('test_cash_rounding_with_excluded_tax_groups (ported)', () => {
  test('the extraction recorded the test, the company default rounding method and groups 3 to 5', () => {
    expect(scenario.generator).toBe('test_cash_rounding_with_excluded_tax_groups');
    expect(scenario.source).toBe('addons/account/tests/test_taxes_tax_totals_summary.py:1699');
    expect(scenario.excludedTaxGroupIds).toEqual([3, 4, 5]);
    expect(scenario.companyRoundingMethod).toBe('round_globally');
    expect(scenario.standInDefaultRoundingMethod).toBe('round_per_line');
  });

  test('the pipeline plus the exclusion matches the expected values (company default round_globally)', () => {
    expect(run().join('\n')).toBe('');
  });

  test('the document is rounding-method sensitive: under round_per_line two group amounts miss the expected literals', () => {
    // The expected values 4.81 and 2.89 are the pinned test's own literals
    // (addons/account/tests/test_taxes_tax_totals_summary.py, captured by the extraction script). Under
    // round_per_line the pipeline computes 4.82 and 2.88 instead: the same document matches Odoo only
    // with the company default method, round_globally.
    const diffs = run('round_per_line');
    expect(diffs).toHaveLength(2);
    expect(diffs[0]).toContain('subtotals[0].taxGroups[0]');
    expect(diffs[0]).toContain('"taxAmount":4.81');
    expect(diffs[0]).toContain('"taxAmount":4.82');
    expect(diffs[1]).toContain('subtotals[0].taxGroups[1]');
    expect(diffs[1]).toContain('"taxAmount":2.89');
    expect(diffs[1]).toContain('"taxAmount":2.88');
  });
});
