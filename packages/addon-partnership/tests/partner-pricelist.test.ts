import { describe, expect, test } from 'bun:test';

import { applyPartnerGradePricelist, partnerPricelistConflictMessage } from '../index';

// Odoo source: odoo-old/addons/partnership/models/res_partner.py:12-24.
const unicorn = { name: 'Unicorn', defaultPricelistId: 7 };

describe('applyPartnerGradePricelist', () => {
  test('no grade id leaves vals unchanged', () => {
    expect(applyPartnerGradePricelist({}, unicorn)).toEqual({ ok: true, vals: {} });
    expect(
      applyPartnerGradePricelist({ gradeId: 0, propertyProductPricelist: 9 }, unicorn),
    ).toEqual({ ok: true, vals: { gradeId: 0, propertyProductPricelist: 9 } });
  });

  test('a grade with no default pricelist leaves vals unchanged', () => {
    expect(
      applyPartnerGradePricelist(
        { gradeId: 1, specificPropertyProductPricelist: 9 },
        { name: 'Unicorn', defaultPricelistId: null },
      ),
    ).toEqual({ ok: true, vals: { gradeId: 1, specificPropertyProductPricelist: 9 } });
  });

  test('no explicit pricelist assigns the grade pricelist', () => {
    expect(applyPartnerGradePricelist({ gradeId: 1 }, unicorn)).toEqual({
      ok: true,
      vals: { gradeId: 1, specificPropertyProductPricelist: 7 },
    });
  });

  test('the same explicit pricelist is kept', () => {
    expect(
      applyPartnerGradePricelist({ gradeId: 1, specificPropertyProductPricelist: 7 }, unicorn),
    ).toEqual({ ok: true, vals: { gradeId: 1, specificPropertyProductPricelist: 7 } });
  });

  test('a different specific pricelist is a UserError message (:18-21)', () => {
    const result = applyPartnerGradePricelist(
      { gradeId: 1, specificPropertyProductPricelist: 8 },
      unicorn,
    );
    expect(result).toEqual({
      ok: false,
      message: partnerPricelistConflictMessage('Unicorn'),
    });
    expect(partnerPricelistConflictMessage('Unicorn')).toBe(
      'You are trying to assign two different pricelists (one directly and one from grade (Unicorn)).',
    );
  });

  test('a different general pricelist is a conflict', () => {
    expect(
      applyPartnerGradePricelist({ gradeId: 1, propertyProductPricelist: 8 }, unicorn),
    ).toEqual({ ok: false, message: partnerPricelistConflictMessage('Unicorn') });
  });

  test('the specific pricelist wins over the general one', () => {
    expect(
      applyPartnerGradePricelist(
        { gradeId: 1, specificPropertyProductPricelist: 7, propertyProductPricelist: 9 },
        unicorn,
      ),
    ).toEqual({
      ok: true,
      vals: { gradeId: 1, specificPropertyProductPricelist: 7, propertyProductPricelist: 9 },
    });
  });

  test('a falsy specific pricelist falls back to the general one, like Python or', () => {
    expect(
      applyPartnerGradePricelist(
        { gradeId: 1, specificPropertyProductPricelist: 0, propertyProductPricelist: 8 },
        unicorn,
      ),
    ).toEqual({ ok: false, message: partnerPricelistConflictMessage('Unicorn') });
  });

  test('the input vals is not mutated', () => {
    const vals = { gradeId: 1 };
    applyPartnerGradePricelist(vals, unicorn);
    expect(vals).toEqual({ gradeId: 1 });
  });
});
