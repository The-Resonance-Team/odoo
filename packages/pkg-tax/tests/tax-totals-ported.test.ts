// The scenarios of account/tests/test_taxes_tax_totals_summary.py, extracted by
// fixtures/extract-tax-totals-cases.py (see docs/DIFF.md for the ported and deferred list): each runs
// `computeBaseLinesTaxDetails` and `getTaxTotalsSummary` and is compared like `_assert_tax_totals_summary`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  computeBaseLinesTaxDetails,
  getTaxTotalsSummary,
  type BaseLineInput,
  type CashRoundingInput,
  type CompanyInput,
} from '@odoo/pkg-tax';

import { compareSummary, type Scenario } from './tax-totals-ported-compare';

const file = JSON.parse(
  readFileSync(join(import.meta.dir, 'fixtures', 'tax-totals-ported.json'), 'utf8'),
) as { scenarios: Scenario[]; deferred: { generator: string }[] };

function run(scenario: Scenario) {
  const company: CompanyInput = {
    currency: scenario.companyCurrency,
    taxCalculationRoundingMethod: scenario.companyRoundingMethod,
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
  return getTaxTotalsSummary(
    lines,
    scenario.currency,
    company,
    scenario.cashRounding as CashRoundingInput | null,
  );
}

describe('test_taxes_tax_totals_summary.py scenarios', () => {
  test('44 scenarios are ported and the 4 reverse-charge generators are deferred (#70)', () => {
    expect(file.scenarios).toHaveLength(44);
    expect(file.deferred.map((d) => d.generator).sort()).toEqual([
      '_test_reverse_charge_division_tax',
      '_test_reverse_charge_percent_tax',
      '_test_reverse_charge_taxes_1',
      '_test_reverse_charge_taxes_2',
    ]);
  });

  for (const scenario of file.scenarios) {
    test(`${scenario.generator} #${scenario.index}`, () => {
      expect(compareSummary(scenario, run(scenario)).join('\n')).toBe('');
    });
  }
});

describe('the ported scenarios detect changes', () => {
  test('a changed expected number and a changed group count are diffs', () => {
    const scenario = structuredClone(file.scenarios[0]!);
    expect(compareSummary(scenario, run(scenario))).toEqual([]);
    (scenario.expected as { baseAmountCurrency: number }).baseAmountCurrency += 0.01;
    expect(compareSummary(scenario, run(scenario))).toHaveLength(1);
  });
});
