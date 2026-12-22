import { describe, expect, test } from 'bun:test';

import {
  adaptPriceUnitToAnotherTaxes,
  adjustPriceUnitFromPrivilege,
  adjustTaxesFromPrivilege,
} from '@odoo/addon-l10n-ph-invoice';
import type { TaxRecord } from '@odoo/addon-l10n-ph-invoice';

import { exemptTax, includedTax, makeTax, standardTax } from './helpers';

// Ported from odoo-old/addons/l10n_ph_invoice/models/l10n_ph_discount_privilege_line_mixin.py
// and odoo-old/addons/account/models/account_tax.py:1344-1392.

const fiscalPosition = { id: 1, taxMap: new Map([[12, [0]]]) };

describe('_adapt_price_unit_to_another_taxes (account_tax.py:1344-1392)', () => {
  test('tax-included 750 at 12% becomes 669.64 on a 0% tax', () => {
    // test_fp_privilege_on_standard_vat (test file:514-548).
    expect(
      adaptPriceUnitToAnotherTaxes({
        priceUnit: 750,
        originalTaxes: [standardTax(12)],
        newTaxes: [exemptTax(0)],
        documentTaxMode: 'tax_included',
      }),
    ).toBeCloseTo(669.64, 2);
  });

  test('tax-excluded lines keep their unit', () => {
    expect(
      adaptPriceUnitToAnotherTaxes({
        priceUnit: 1000,
        originalTaxes: [standardTax(12)],
        newTaxes: [exemptTax(0)],
        documentTaxMode: 'tax_excluded',
      }),
    ).toBe(1000);
  });

  test('no adaptation when the taxes are unchanged or not all included', () => {
    expect(
      adaptPriceUnitToAnotherTaxes({
        priceUnit: 750,
        originalTaxes: [standardTax(12)],
        newTaxes: [standardTax(12)],
        documentTaxMode: 'tax_included',
      }),
    ).toBe(750);
    expect(
      adaptPriceUnitToAnotherTaxes({
        priceUnit: 750,
        originalTaxes: [
          includedTax(13),
          makeTax({ id: 15, amount: 2, priceIncludeOverride: 'tax_excluded' }),
        ],
        newTaxes: [exemptTax(0)],
        documentTaxMode: 'tax_included',
      }),
    ).toBe(750);
  });
});

describe('_adjust_taxes_from_privilege (mixin:137-151)', () => {
  const record = (id: number): TaxRecord => ({ ...standardTax(id), fiscalPositionIds: [] });

  test('a fiscal position maps the original taxes and remembers them', () => {
    const map = {
      id: 1,
      taxMap: new Map([
        [12, [0]],
        [2, [5]],
      ]),
    };
    expect(
      adjustTaxesFromPrivilege({
        taxIds: [record(12), record(2)],
        originalTaxIds: [],
        fiscalPosition: map,
      }),
    ).toEqual({ newTaxIds: [0, 5], originalTaxIds: [12, 2] });
  });

  test('without a fiscal position the pre-privilege taxes are restored', () => {
    expect(
      adjustTaxesFromPrivilege({
        taxIds: [record(0)],
        originalTaxIds: [record(12)],
        fiscalPosition: null,
      }),
    ).toEqual({ newTaxIds: [12], originalTaxIds: [] });
    expect(
      adjustTaxesFromPrivilege({
        taxIds: [record(0)],
        originalTaxIds: [],
        fiscalPosition: null,
      }),
    ).toEqual({ newTaxIds: [0], originalTaxIds: [] });
  });
});

describe('_adjust_price_unit_from_privilege (mixin:111-135)', () => {
  const taxById = new Map<number, TaxRecord>([
    [12, { ...standardTax(12), fiscalPositionIds: [] }],
    [0, { ...exemptTax(0), fiscalPositionIds: [] }],
  ]);

  test('with a fiscal position the unit is adapted and the original kept', () => {
    expect(
      adjustPriceUnitFromPrivilege({
        priceUnit: 750,
        taxIds: [taxById.get(12)!],
        originalTaxIds: [],
        originalPriceUnit: 0,
        fiscalPosition,
        documentTaxMode: 'tax_included',
        taxById,
      }),
    ).toEqual({ newPriceUnit: expect.closeTo(669.64, 2), originalPriceUnit: 750 });
  });

  test('without a fiscal position a remembered unit is restored', () => {
    expect(
      adjustPriceUnitFromPrivilege({
        priceUnit: 80,
        taxIds: [taxById.get(0)!],
        originalTaxIds: [],
        originalPriceUnit: 100,
        fiscalPosition: null,
        taxById,
      }),
    ).toEqual({ newPriceUnit: 100, originalPriceUnit: 0 });
  });

  test('without a fiscal position and no remembered unit nothing changes', () => {
    expect(
      adjustPriceUnitFromPrivilege({
        priceUnit: 100,
        taxIds: [taxById.get(12)!],
        originalTaxIds: [],
        originalPriceUnit: 0,
        fiscalPosition: null,
        taxById,
      }),
    ).toEqual({ newPriceUnit: 100, originalPriceUnit: 0 });
  });

  test('the pre-any-privilege taxes drive a re-application', () => {
    // test_apply_privilege_on_top_of_existing_privilege (test file:740-778).
    expect(
      adjustPriceUnitFromPrivilege({
        priceUnit: 669.64,
        taxIds: [taxById.get(0)!],
        originalTaxIds: [taxById.get(12)!],
        originalPriceUnit: 750,
        fiscalPosition,
        documentTaxMode: 'tax_included',
        taxById,
      }),
    ).toEqual({ newPriceUnit: expect.closeTo(669.64, 2), originalPriceUnit: 750 });
  });
});
