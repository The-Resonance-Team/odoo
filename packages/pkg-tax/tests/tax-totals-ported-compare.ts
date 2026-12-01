// `_assert_tax_totals_summary` (account/tests/common.py:1055-1113): the summary is compared with the
// numbers of the Odoo test after `fix_monetary_value` snaps every monetary value that `is_zero` equals
// its expected value to that value (an assertion detail of the Odoo test: the differential vectors compare
// exactly). Fields the Odoo test ignores are dropped, and the company-currency amounts of a single-currency
// document too.
import { floatIsZero } from '@odoo/pkg-currency/float-round';
import type { CurrencyInput, TaxTotalsSummary } from '@odoo/pkg-tax';

type Plain = Record<string, unknown>;

const IGNORED = [
  'displayInCompanyCurrency',
  'groupName',
  'groupLabel',
  'involvedTaxIds',
  'companyCurrencyPd',
  'currencyPd',
  'hasTaxGroups',
];
const COMPANY_ONLY = [
  'taxAmount',
  'baseAmount',
  'displayBaseAmount',
  'companyCurrencyId',
  'totalAmount',
];
const MONETARY_COMPANY = [
  'taxAmount',
  'baseAmount',
  'displayBaseAmount',
  'totalAmount',
  'cashRoundingBaseAmount',
  'nonDeductibleTaxAmount',
];
const MONETARY_CURRENCY = [
  'taxAmountCurrency',
  'baseAmountCurrency',
  'displayBaseAmountCurrency',
  'totalAmountCurrency',
  'cashRoundingBaseAmountCurrency',
  'nonDeductibleTaxAmountCurrency',
];

export interface Scenario {
  generator: string;
  index: number;
  currency: CurrencyInput;
  companyCurrency: CurrencyInput;
  rate: number;
  companyRoundingMethod: 'round_per_line' | 'round_globally';
  lines: {
    priceUnit: number;
    quantity: number;
    discount: number;
    taxes: Parameters<typeof JSON.stringify>[0][];
  }[];
  cashRounding: { rounding: number; strategy: string; roundingMethod: string } | null;
  expected: Plain;
}

function fix(
  current: Plain,
  expected: Plain,
  currency: CurrencyInput,
  companyCurrency: CurrencyInput,
): Plain {
  const result = { ...current };
  for (const [key, value] of Object.entries(result)) {
    const want = expected[key];
    const monetary = MONETARY_CURRENCY.includes(key)
      ? currency
      : MONETARY_COMPANY.includes(key)
        ? companyCurrency
        : null;
    if (monetary && typeof want === 'number' && typeof value === 'number') {
      if (floatIsZero(value - want, { precisionRounding: monetary.rounding })) result[key] = want;
    }
  }
  return result;
}

function strip(values: Plain, multiCurrency: boolean): Plain {
  const dropped = multiCurrency ? IGNORED : [...IGNORED, ...COMPANY_ONLY];
  return Object.fromEntries(Object.entries(values).filter(([key]) => !dropped.includes(key)));
}

/** Returns the differences, empty when the summary is what the Odoo test expects. */
export function compareSummary(scenario: Scenario, summary: TaxTotalsSummary): string[] {
  const multi = summary.currencyId !== summary.companyCurrencyId;
  const diffs: string[] = [];
  const same = (path: string, got: unknown, want: unknown): void => {
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      diffs.push(`${path}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
    }
  };
  const { currency, companyCurrency } = scenario;
  const sorted = (values: Plain): Plain =>
    Object.fromEntries(Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1)));
  const top = (values: Plain): Plain => ({
    ...values,
    subtotals: (values.subtotals as unknown[]).length,
  });
  const expected = scenario.expected;
  const wantSubtotals = expected.subtotals as Plain[];
  same(
    'summary',
    sorted(
      top(fix(strip(summary as unknown as Plain, multi), expected, currency, companyCurrency)),
    ),
    sorted(top(expected)),
  );
  summary.subtotals.forEach((subtotal, i) => {
    const want = wantSubtotals[i];
    if (!want) return;
    const view = (values: Plain): Plain => ({
      ...values,
      taxGroups: (values.taxGroups as unknown[]).length,
    });
    same(
      `subtotals[${i}]`,
      sorted(
        view(fix(strip(subtotal as unknown as Plain, multi), want, currency, companyCurrency)),
      ),
      sorted(view(want)),
    );
    const wantGroups = want.taxGroups as Plain[];
    subtotal.taxGroups.forEach((group, j) => {
      const wantGroup = wantGroups[j];
      if (!wantGroup) return;
      same(
        `subtotals[${i}].taxGroups[${j}]`,
        sorted(fix(strip(group as unknown as Plain, multi), wantGroup, currency, companyCurrency)),
        sorted(wantGroup),
      );
    });
  });
  return diffs;
}
