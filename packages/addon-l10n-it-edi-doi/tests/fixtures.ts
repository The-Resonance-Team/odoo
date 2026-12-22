// Shared values for the Declaration of Intent tests.
// The declaration mirrors tests/common.py:10-25 (threshold 1000, 2019 validity).

import type {
  DoiCurrencyRef,
  DoiDeclarationRecord,
  DoiNamedRef,
} from '@odoo/addon-l10n-it-edi-doi';

export const EUR: DoiCurrencyRef = { id: 1, name: 'EUR', rounding: 0.01 };
export const COMPANY: DoiNamedRef = { id: 10, name: 'My Company' };
export const ITALIAN_PARTNER: DoiNamedRef = { id: 20, name: 'Italian Partner' };

/** The declaration of tests/common.py:10-25, already validated. */
export function declaration(overrides: Partial<DoiDeclarationRecord> = {}): DoiDeclarationRecord {
  return {
    id: 100,
    displayName: 'test 2019-threshold 1000',
    state: 'active',
    company: COMPANY,
    partner: ITALIAN_PARTNER,
    currency: EUR,
    issueDate: '2019-01-01',
    startDate: '2019-01-01',
    endDate: '2019-12-31',
    threshold: 1000,
    invoiced: 0,
    notYetInvoiced: 0,
    ...overrides,
  };
}

/** The en_US `formatLang` output for EUR: two decimals, grouping, NBSP, symbol after. */
export function formatEur(amount: number): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted}\u00a0€`;
}
