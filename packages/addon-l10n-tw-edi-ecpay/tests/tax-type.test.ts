import { describe, expect, test } from 'bun:test';

import {
  checkTaxTypeConstraint,
  checkTaxTypeOnInvoiceLines,
  computeEcpayTaxType,
  determineTaxTypes,
  invoiceTypeFromTaxTypes,
  isZeroTaxRateFor,
  specialTaxTypeOnchange,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('account.tax ECPay codes', () => {
  test('computeEcpayTaxType: TW taxes are zero rate at amount 0, others have no type', () => {
    expect(computeEcpayTaxType('TW', 5)).toBe('1');
    expect(computeEcpayTaxType('TW', 0)).toBe('2');
    expect(computeEcpayTaxType('VN', 5)).toBe(false);
  });

  test('specialTaxTypeOnchange only keeps the value for types 3 and 4', () => {
    expect(specialTaxTypeOnchange('1', '3')).toBe(false);
    expect(specialTaxTypeOnchange('2', '3')).toBe(false);
    expect(specialTaxTypeOnchange('3', '8')).toBe('8');
    expect(specialTaxTypeOnchange('4', '2')).toBe('2');
  });

  test('checkTaxTypeConstraint returns the first Odoo UserError message', () => {
    expect(checkTaxTypeConstraint({ taxType: '3', specialTaxType: '1', amount: 0 })).toBe(
      'Invalid special tax type for Duty free tax type.',
    );
    expect(checkTaxTypeConstraint({ taxType: '2', amount: 5 })).toBe(
      'Zero tax rate and Duty free tax type must have a tax amount of 0.',
    );
    expect(checkTaxTypeConstraint({ taxType: '3', amount: 0.5 })).toBe(
      'Zero tax rate and Duty free tax type must have a tax amount of 0.',
    );
    expect(checkTaxTypeConstraint({ taxType: '1', amount: 5 })).toBeNull();
    expect(checkTaxTypeConstraint({ taxType: '3', specialTaxType: '8', amount: 0 })).toBeNull();
  });
});

describe('determineTaxTypes', () => {
  test('no tax at all', () => {
    expect(determineTaxTypes([])).toEqual({
      taxType: false,
      specialTaxType: false,
      isZeroTaxRate: false,
    });
    expect(determineTaxTypes([{ taxes: [] }])).toEqual({
      taxType: false,
      specialTaxType: false,
      isZeroTaxRate: false,
    });
  });

  test('one tax type', () => {
    expect(determineTaxTypes([{ taxes: [{ taxType: '1' }] }])).toEqual({
      taxType: '1',
      specialTaxType: 0,
      isZeroTaxRate: false,
    });
    expect(determineTaxTypes([{ taxes: [{ taxType: '2' }] }])).toEqual({
      taxType: '2',
      specialTaxType: 0,
      isZeroTaxRate: true,
    });
  });

  test('duty free keeps special type 8 only', () => {
    expect(determineTaxTypes([{ taxes: [{ taxType: '3', specialTaxType: '8' }] }])).toEqual({
      taxType: '3',
      specialTaxType: 8,
      isZeroTaxRate: false,
    });
    expect(determineTaxTypes([{ taxes: [{ taxType: '3' }] }])).toEqual({
      taxType: '3',
      specialTaxType: false,
      isZeroTaxRate: false,
    });
  });

  test('special rate converts the first special type to an integer', () => {
    expect(determineTaxTypes([{ taxes: [{ taxType: '4', specialTaxType: '2' }] }])).toEqual({
      taxType: '4',
      specialTaxType: 2,
      isZeroTaxRate: false,
    });
  });

  test('mixed types become 9 and keep the zero-rate flag', () => {
    expect(determineTaxTypes([{ taxes: [{ taxType: '1' }, { taxType: '2' }] }])).toEqual({
      taxType: '9',
      specialTaxType: 0,
      isZeroTaxRate: true,
    });
    expect(determineTaxTypes([{ taxes: [{ taxType: '1' }, { taxType: '3' }] }])).toEqual({
      taxType: '9',
      specialTaxType: 0,
      isZeroTaxRate: false,
    });
  });

  test('a tax without an ECPay type is a set member, not an empty set', () => {
    expect(determineTaxTypes([{ taxes: [{ taxType: false }] }])).toEqual({
      taxType: false,
      specialTaxType: 0,
      isZeroTaxRate: false,
    });
  });
});

describe('invoice type', () => {
  test('invoiceTypeFromTaxTypes', () => {
    expect(invoiceTypeFromTaxTypes('3', 8)).toBe('08');
    expect(invoiceTypeFromTaxTypes('3', false)).toBe('07');
    expect(invoiceTypeFromTaxTypes('4', 0)).toBe('08');
    expect(invoiceTypeFromTaxTypes('1', 0)).toBe('07');
    expect(invoiceTypeFromTaxTypes('9', 0)).toBe('07');
    expect(invoiceTypeFromTaxTypes(false, false)).toBe('07');
  });

  test('isZeroTaxRateFor needs at least one line tax', () => {
    const determination = determineTaxTypes([{ taxes: [{ taxType: '2' }] }]);
    expect(isZeroTaxRateFor(determination, true)).toBe(true);
    expect(isZeroTaxRateFor(determination, false)).toBe(false);
  });
});

describe('checkTaxTypeOnInvoiceLines', () => {
  test('a line without tax reports the missing tax twice, as Odoo does', () => {
    expect(checkTaxTypeOnInvoiceLines([{ taxes: [] }])).toEqual([
      'Invoice lines without taxes or more than one tax are not allowed.',
      'Please fill in the tax on the invoice lines and select the Ecpay tax type for taxes.',
    ]);
  });

  test('more than one tax on a line', () => {
    expect(checkTaxTypeOnInvoiceLines([{ taxes: [{ taxType: '1' }, { taxType: '1' }] }])).toContain(
      'Invoice lines without taxes or more than one tax are not allowed.',
    );
  });

  test('mixed price include and exclude', () => {
    expect(
      checkTaxTypeOnInvoiceLines([
        { taxes: [{ taxType: '1', priceInclude: true }] },
        { taxes: [{ taxType: '1', priceInclude: false }] },
      ]),
    ).toContain('Invoice lines with different tax include/exclude are not allowed.');
  });

  test('special tax type mixed with another type', () => {
    expect(
      checkTaxTypeOnInvoiceLines([
        { taxes: [{ taxType: '4', specialTaxType: '1' }, { taxType: '1' }] },
      ]),
    ).toContain('Special tax type cannot be mixed with other tax types.');
  });

  test('duty free with special type 8 mixed with another type', () => {
    expect(
      checkTaxTypeOnInvoiceLines([
        { taxes: [{ taxType: '3', specialTaxType: '8' }, { taxType: '1' }] },
      ]),
    ).toContain('Duty free with special tax type cannot be mixed with other tax types.');
  });

  test('taxable amount must be 5%', () => {
    expect(checkTaxTypeOnInvoiceLines([{ taxes: [{ taxType: '1', amount: 10 }] }])).toContain(
      'Amount for Taxable tax type must be 5%.',
    );
  });

  test('a valid line has no error', () => {
    expect(
      checkTaxTypeOnInvoiceLines([{ taxes: [{ taxType: '1', amount: 5, priceInclude: false }] }]),
    ).toEqual([]);
  });
});
