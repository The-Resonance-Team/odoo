// The two out-of-scope throws of `getTaxTotalsSummary`: a `non_deductible` line (#70) and a taxed line
// whose tax has no tax group. Both must fail loudly instead of producing wrong totals.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  computeBaseLinesTaxDetails,
  getTaxTotalsSummary,
  type BaseLineInput,
  type CompanyInput,
} from '@odoo/pkg-tax';

import type { Scenario } from './tax-totals-ported-compare';

const file = JSON.parse(
  readFileSync(join(import.meta.dir, 'fixtures', 'tax-totals-ported.json'), 'utf8'),
) as { scenarios: Scenario[] };
const scenario = file.scenarios.find((s) => s.lines.some((line) => line.taxes.length > 0))!;
const company: CompanyInput = {
  currency: scenario.companyCurrency,
  taxCalculationRoundingMethod: scenario.companyRoundingMethod,
};

function lines(strip: boolean) {
  return computeBaseLinesTaxDetails(
    scenario.lines.map(
      (line, id) =>
        ({
          id,
          priceUnit: line.priceUnit,
          quantity: line.quantity,
          discount: line.discount,
          taxes: strip ? line.taxes.map((tax) => ({ ...tax, taxGroup: null })) : line.taxes,
          currency: scenario.currency,
          rate: scenario.rate,
        }) as BaseLineInput,
    ),
    company,
  );
}

describe('getTaxTotalsSummary out-of-scope throws', () => {
  test('a taxed line whose tax has no tax group throws', () => {
    expect(() => getTaxTotalsSummary(lines(true), scenario.currency, company)).toThrow(
      /has no tax group/,
    );
  });

  test('a non_deductible line throws', () => {
    const rounded = lines(false).map((line, i) =>
      i === 0 ? { ...line, specialType: 'non_deductible' as never } : line,
    );
    expect(() => getTaxTotalsSummary(rounded, scenario.currency, company)).toThrow(
      /non_deductible/,
    );
  });
});
