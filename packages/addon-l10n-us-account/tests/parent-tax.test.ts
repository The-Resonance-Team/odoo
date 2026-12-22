import { describe, expect, test } from 'bun:test';

import {
  US_PARENT_TAX_MESSAGES,
  UsParentTaxError,
  usParentTaxViolation,
  validateUsParentTax,
  type UsParentTaxLink,
} from '@odoo/addon-l10n-us-account';

const link = (values: Partial<UsParentTaxLink> & { id: bigint }): UsParentTaxLink => ({
  exemptParentIds: [],
  nontaxableParentIds: [],
  exemptChildIds: [],
  nontaxableChildIds: [],
  ...values,
});

describe('usParentTaxViolation (account_tax.py:71-86)', () => {
  test('a tax with no parent and no nesting is valid', () => {
    expect(usParentTaxViolation(link({ id: 1n }), [])).toBeNull();
    expect(
      usParentTaxViolation(link({ id: 1n, exemptParentIds: [2n] }), [link({ id: 2n })]),
    ).toBeNull();
  });

  test('a tax cannot be its own exempt or nontaxable tax', () => {
    expect(usParentTaxViolation(link({ id: 1n, exemptParentIds: [1n] }), [])).toBe('self_parent');
    expect(
      usParentTaxViolation(link({ id: 1n, nontaxableParentIds: [1n] }), [link({ id: 1n })]),
    ).toBe('self_parent');
  });

  test('an exempt or nontaxable tax cannot have children of its own', () => {
    expect(
      usParentTaxViolation(link({ id: 1n, exemptParentIds: [2n], exemptChildIds: [3n] }), [
        link({ id: 2n }),
      ]),
    ).toBe('nested_parent');
    expect(
      usParentTaxViolation(link({ id: 1n, nontaxableParentIds: [2n], nontaxableChildIds: [3n] }), [
        link({ id: 2n }),
      ]),
    ).toBe('nested_parent');
  });

  test('an exempt or nontaxable tax cannot itself be a child', () => {
    expect(
      usParentTaxViolation(link({ id: 1n, exemptParentIds: [2n] }), [
        link({ id: 2n, nontaxableParentIds: [9n] }),
      ]),
    ).toBe('nested_parent');
  });

  test('children without a parent are not checked, and self wins over nesting', () => {
    expect(usParentTaxViolation(link({ id: 1n, exemptChildIds: [3n] }), [])).toBeNull();
    expect(
      usParentTaxViolation(link({ id: 1n, exemptParentIds: [1n], exemptChildIds: [3n] }), [
        link({ id: 1n }),
      ]),
    ).toBe('self_parent');
  });
});

describe('validateUsParentTax', () => {
  test('raises the Odoo message for each violation', () => {
    const self = (): unknown => validateUsParentTax(link({ id: 1n, exemptParentIds: [1n] }), []);
    expect(self).toThrow(UsParentTaxError);
    expect(self).toThrow(US_PARENT_TAX_MESSAGES.self_parent);
    const nested = (): unknown =>
      validateUsParentTax(link({ id: 1n, exemptParentIds: [2n], exemptChildIds: [3n] }), [
        link({ id: 2n }),
      ]);
    expect(nested).toThrow(US_PARENT_TAX_MESSAGES.nested_parent);
    const error = (() => {
      try {
        nested();
      } catch (caught) {
        return caught as UsParentTaxError;
      }
      throw new Error('expected a violation');
    })();
    expect(error.code).toBe('nested_parent');
  });

  test('does nothing when valid', () => {
    expect(() =>
      validateUsParentTax(link({ id: 1n, exemptParentIds: [2n] }), [link({ id: 2n })]),
    ).not.toThrow();
  });
});
