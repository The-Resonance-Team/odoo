import { describe, expect, test } from 'bun:test';

import {
  accumulatePeriodValues,
  checkPartnerTaxDates,
  companyParentOfDomain,
  monthBounds,
  partnerTaxRegimeDomain,
  periodAccumulationDomains,
  type CompanyHierarchy,
  type PeriodAccumulationTax,
} from '@odoo/addon-l10n-ar-withholding';

/** Company 3 -> 2 -> 1, the root. */
const hierarchy: CompanyHierarchy = {
  parentById: new Map<bigint, bigint | null>([
    [1n, null],
    [2n, 1n],
    [3n, 2n],
  ]),
};

describe('partner tax validity dates', () => {
  test('from date must be strictly lower than to date', () => {
    // Odoo test_partner_tax_dates_constraint.
    expect(checkPartnerTaxDates({ fromDate: '2026-07-22', toDate: '2026-07-21' })).toBe(
      '"From date" must be lower than "To date" on Withholding (AR) taxes.',
    );
    expect(checkPartnerTaxDates({ fromDate: '2026-07-22', toDate: '2026-07-22' })).toBe(
      '"From date" must be lower than "To date" on Withholding (AR) taxes.',
    );
  });

  test('open ends and ordered ranges are valid', () => {
    expect(checkPartnerTaxDates({ fromDate: '2026-07-22', toDate: '2026-07-23' })).toBeNull();
    expect(checkPartnerTaxDates({ fromDate: '2026-07-22', toDate: null })).toBeNull();
    expect(checkPartnerTaxDates({ fromDate: null, toDate: '2026-07-22' })).toBeNull();
    expect(checkPartnerTaxDates({ fromDate: null, toDate: null })).toBeNull();
  });
});

describe('company parent-of domain', () => {
  test('the company and its ancestors are allowed, then False', () => {
    // check_company_domain_parent_of: parent_path order is root first.
    expect(companyParentOfDomain([3n], hierarchy)).toEqual([
      ['company_id', 'in', [1n, 2n, 3n, false]],
    ]);
  });

  test('no company allows only the shared records', () => {
    expect(companyParentOfDomain([], hierarchy)).toEqual([['company_id', '=', false]]);
  });

  test('several companies repeat the ancestor list like the Odoo comprehension', () => {
    expect(companyParentOfDomain([3n, 2n], hierarchy)).toEqual([
      ['company_id', 'in', [1n, 2n, 3n, 1n, 2n, false]],
    ]);
  });
});

describe('partner regime domain', () => {
  test('without a date it selects the company regimes of the partner', () => {
    expect(
      partnerTaxRegimeDomain({
        companyId: 3n,
        companyHierarchy: hierarchy,
        commercialPartnerId: 7n,
        typeTaxUse: 'purchase',
      }),
    ).toEqual([
      ['company_id', 'in', [1n, 2n, 3n, false]],
      ['partner_id', '=', 7n],
      ['tax_id.is_withholding_tax', '=', true],
      ['tax_id.type_tax_use', '=', 'purchase'],
      ['tax_id.active', '=', true],
    ]);
  });

  test('with a date both validity bounds are open-ended', () => {
    expect(
      partnerTaxRegimeDomain({
        companyId: 3n,
        companyHierarchy: hierarchy,
        commercialPartnerId: 7n,
        typeTaxUse: 'sale',
        date: '2023-01-05',
      }),
    ).toEqual([
      ['company_id', 'in', [1n, 2n, 3n, false]],
      ['partner_id', '=', 7n],
      ['tax_id.is_withholding_tax', '=', true],
      ['tax_id.type_tax_use', '=', 'sale'],
      ['tax_id.active', '=', true],
      '&',
      '|',
      ['from_date', '<=', '2023-01-05'],
      ['from_date', '=', false],
      '|',
      ['to_date', '>=', '2023-01-05'],
      ['to_date', '=', false],
    ]);
  });
});

describe('month bounds', () => {
  test('the first and last calendar day', () => {
    // start_of/end_of(date, 'month').
    expect(monthBounds('2023-01-15')).toEqual({ start: '2023-01-01', end: '2023-01-31' });
    expect(monthBounds('2023-02-05')).toEqual({ start: '2023-02-01', end: '2023-02-28' });
    expect(monthBounds('2024-02-10')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(monthBounds('2023-12-31')).toEqual({ start: '2023-12-01', end: '2023-12-31' });
  });

  test('an invalid day is refused', () => {
    expect(() => monthBounds('2023-1-5')).toThrow('invalid date');
    expect(() => monthBounds('2023-13-05')).toThrow('invalid month');
  });
});

const tax: PeriodAccumulationTax = {
  id: 11n,
  companyId: 3n,
  rootCompanyId: 1n,
  withholdingTaxType: 'earnings',
  arcaCode: '110',
};

describe('period accumulation domains', () => {
  test('the month, the partner and the excluded payment', () => {
    const domains = periodAccumulationDomains({
      tax,
      commercialPartnerId: 7n,
      date: '2023-01-15',
      excludePaymentId: 99n,
    });
    expect(domains.lines).toEqual([
      ['company_id', 'child_of', 3n],
      ['parent_state', '=', 'posted'],
      ['date', '>=', '2023-01-01'],
      ['date', '<=', '2023-01-31'],
      ['partner_id', '=', 7n],
      ['payment_id', '!=', 99n],
    ]);
    expect(domains.regime).toEqual([
      ['company_id', 'child_of', 1n],
      ['l10n_ar_withholding_tax_type', 'in', ['earnings', 'earnings_scale']],
      ['l10n_ar_code', '=', '110'],
    ]);
    expect(domains.taxLine).toEqual([...domains.lines, ['tax_line_id', 'any', domains.regime]]);
    expect(domains.baseLine).toEqual([...domains.lines, ['tax_ids', 'any', domains.regime]]);
  });

  test('without a payment the common domain has no exclusion', () => {
    const domains = periodAccumulationDomains({
      tax,
      commercialPartnerId: 7n,
      date: '2023-01-15',
    });
    expect(domains.lines).not.toContainEqual(['payment_id', '!=', 99n]);
    expect(domains.lines).toHaveLength(5);
  });

  test('a tax without ARCA code groups on itself', () => {
    // "When no code is set, fall back to the tax itself to avoid wrongly grouping all False together."
    const domains = periodAccumulationDomains({
      tax: { ...tax, arcaCode: null },
      commercialPartnerId: 7n,
      date: '2023-01-15',
    });
    expect(domains.regime).toEqual([
      ['company_id', 'child_of', 1n],
      ['l10n_ar_withholding_tax_type', 'in', ['earnings', 'earnings_scale']],
      ['id', '=', 11n],
    ]);
  });

  test('only an earnings regime accumulates', () => {
    expect(() =>
      periodAccumulationDomains({
        tax: { ...tax, withholdingTaxType: 'iibb_untaxed' },
        commercialPartnerId: 7n,
        date: '2023-01-15',
      }),
    ).toThrow("Doesn't make sense to compute accumulation for other regimes");
  });
});

describe('accumulation values', () => {
  test('the withheld balance is negated, absent groups are zero', () => {
    expect(accumulatePeriodValues(1000, -100)).toEqual({ base: 1000, withheld: 100 });
    expect(accumulatePeriodValues(null, null)).toEqual({ base: 0, withheld: 0 });
  });
});
