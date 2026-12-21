import { describe, expect, test } from 'bun:test';

import {
  B2B_GST_TREATMENTS,
  COMMERCIAL_FIELDS_EXTENSION,
  GST_GROUP_REFS,
  computeGstTreatment,
  computeMoveGstTreatment,
  defaultTaxesForRegistrationType,
  forceRestrictiveAuditTrail,
  gstRegisteredEnabled,
  gstRegistrationTypeFromVat,
  hsnCodeDigit,
  isNoItcTaxName,
  planGstTaxActivation,
  qrCodeFlag,
  type GstTaxActivation,
} from '@odoo/addon-l10n-in';

const valid = (vat: string | null | undefined): boolean =>
  vat === '24ABCPM8965E1ZE' || vat === '27DJMPM8965E1ZE';

describe('GST treatment', () => {
  test('the partner treatment wins over country and VAT', () => {
    expect(
      computeGstTreatment({
        partnerTreatment: 'composition',
        partnerCountryCode: 'US',
        vat: null,
        checkVat: valid,
      }),
    ).toBe('composition');
  });

  test('a foreign partner is overseas, otherwise a valid VAT is regular and the rest consumer', () => {
    const base = { partnerTreatment: null, checkVat: valid };
    expect(computeGstTreatment({ ...base, partnerCountryCode: 'US', vat: '24ABCPM8965E1ZE' })).toBe(
      'overseas',
    );
    expect(computeGstTreatment({ ...base, partnerCountryCode: 'IN', vat: '24ABCPM8965E1ZE' })).toBe(
      'regular',
    );
    expect(computeGstTreatment({ ...base, partnerCountryCode: 'IN', vat: 'BAD' })).toBe('consumer');
    // No country falls through to the VAT test, like Odoo's country_id and/or chain.
    expect(computeGstTreatment({ ...base, partnerCountryCode: null, vat: '24ABCPM8965E1ZE' })).toBe(
      'regular',
    );
    expect(computeGstTreatment({ ...base, partnerCountryCode: null, vat: null })).toBe('consumer');
  });

  test('the invoice treatment is only recomputed on an Indian draft', () => {
    const input = {
      partnerTreatment: 'regular' as const,
      partnerCountryCode: 'IN',
      vat: '24ABCPM8965E1ZE',
      checkVat: valid,
    };
    expect(computeMoveGstTreatment({ ...input, countryCode: 'IN', state: 'draft' })).toBe(
      'regular',
    );
    expect(computeMoveGstTreatment({ ...input, countryCode: 'IN', state: 'posted' })).toBe(null);
    expect(computeMoveGstTreatment({ ...input, countryCode: 'US', state: 'draft' })).toBe(null);
  });

  test('the B2B list and GST groups are the Odoo ones', () => {
    expect(B2B_GST_TREATMENTS).toEqual([
      'regular',
      'composition',
      'deemed_export',
      'uin_holders',
      'special_economic_zone',
    ]);
    expect(COMMERCIAL_FIELDS_EXTENSION).toEqual([
      'l10n_in_gst_treatment',
      'l10n_in_pan_entity_id',
      'l10n_in_tan',
    ]);
    expect(GST_GROUP_REFS).toEqual([
      'sgst_group',
      'cgst_group',
      'igst_group',
      'cess_group',
      'gst_group',
      'exempt_group',
      'nil_rated_group',
      'non_gst_supplies_group',
    ]);
  });
});

describe('No-ITC tax names', () => {
  test('matches the company-prefixed purchase composition pattern only', () => {
    expect(isNoItcTaxName('7_purchase_5_composition', 7)).toBe(false);
    expect(isNoItcTaxName('7_sgst_purchase_5_composition', 7)).toBe(true);
    expect(isNoItcTaxName('7_sgst_purchase_5_composition', 8)).toBe(false);
    expect(isNoItcTaxName('7_sgst_sale_5_composition', 7)).toBe(false);
    expect(isNoItcTaxName('7_sgst_purchase_5', 7)).toBe(false);
  });
});

const tax = (overrides: Partial<GstTaxActivation> & { id: number }): GstTaxActivation => ({
  typeTaxUse: 'sale',
  reverseCharge: false,
  taxType: 'gst',
  isNoItc: false,
  childrenTaxIds: [],
  ...overrides,
});

describe('GST tax activation plan', () => {
  const standardSale = tax({ id: 1 });
  const standardPurchase = tax({ id: 2, typeTaxUse: 'purchase' });
  const noItc = tax({ id: 3, typeTaxUse: 'purchase', isNoItc: true });
  const reverseCharge = tax({ id: 4, typeTaxUse: 'purchase', reverseCharge: true });
  const exemptSale = tax({ id: 5, taxType: 'exempt' });
  const exemptPurchase = tax({ id: 6, typeTaxUse: 'purchase', taxType: 'exempt' });
  const child = tax({ id: 7, typeTaxUse: 'purchase' });
  const parent = tax({ id: 8, childrenTaxIds: [7] });
  const taxes = [
    standardSale,
    standardPurchase,
    noItc,
    reverseCharge,
    exemptSale,
    exemptPurchase,
    child,
    parent,
  ];

  test('regular keeps every non no-ITC tax', () => {
    expect(planGstTaxActivation({ registrationType: 'regular', taxes })).toEqual({
      activate: [1, 2, 4, 5, 6, 7, 8],
      deactivate: [3],
    });
  });

  test('composition keeps reverse-charge purchases, no-ITC and zero-rated taxes', () => {
    expect(planGstTaxActivation({ registrationType: 'composition', taxes })).toEqual({
      activate: [3, 4, 5, 6],
      deactivate: [1, 2, 7, 8],
    });
  });

  test('unregistered keeps no-ITC and purchase zero-rated taxes', () => {
    expect(planGstTaxActivation({ registrationType: null, taxes })).toEqual({
      activate: [3, 6],
      deactivate: [1, 2, 4, 5, 7, 8],
    });
  });

  test('a child tax is activated with its parent even when it is no-ITC', () => {
    const noItcChild = tax({ id: 9, typeTaxUse: 'purchase', isNoItc: true });
    const noItcParent = tax({ id: 10, childrenTaxIds: [9] });
    const plan = planGstTaxActivation({
      registrationType: 'regular',
      taxes: [noItcParent, noItcChild],
    });
    expect(plan.activate).toEqual([10, 9]);
    expect(plan.deactivate).toEqual([]);
  });
});

describe('Registration and company flags', () => {
  test('registration type from VAT only changes an eligible company', () => {
    const base = {
      countryCode: 'IN',
      vat: '24ABCPM8965E1ZE',
      currentType: null,
      companyInUserCompanies: true,
      vatValid: true,
    };
    expect(gstRegistrationTypeFromVat(base)).toBe('regular');
    expect(gstRegistrationTypeFromVat({ ...base, vatValid: false })).toBe(null);
    expect(gstRegistrationTypeFromVat({ ...base, currentType: 'composition' })).toBe(undefined);
    expect(gstRegistrationTypeFromVat({ ...base, vat: null })).toBe(undefined);
    expect(gstRegistrationTypeFromVat({ ...base, countryCode: 'US' })).toBe(undefined);
    expect(gstRegistrationTypeFromVat({ ...base, companyInUserCompanies: false })).toBe(undefined);
  });

  test('registration-type tax defaults', () => {
    expect(defaultTaxesForRegistrationType('regular')).toEqual({
      saleTaxXmlid: 'sgst_sale_5',
      purchaseTaxXmlid: 'sgst_purchase_5',
    });
    expect(defaultTaxesForRegistrationType('composition')).toEqual({
      saleTaxXmlid: null,
      purchaseTaxXmlid: 'sgst_purchase_5_composition',
    });
    expect(defaultTaxesForRegistrationType(null)).toEqual({
      saleTaxXmlid: null,
      purchaseTaxXmlid: null,
    });
  });

  test('HSN digit setting, audit trail, QR code and registered flag', () => {
    expect(hsnCodeDigit({ countryCode: 'IN', hasVat: true })).toBe('4');
    expect(hsnCodeDigit({ countryCode: 'IN', hasVat: false })).toBe(null);
    expect(hsnCodeDigit({ countryCode: 'US', hasVat: true })).toBe(null);
    expect(forceRestrictiveAuditTrail({ countryCode: 'IN', existingAccounting: true })).toBe(true);
    expect(forceRestrictiveAuditTrail({ countryCode: 'IN', existingAccounting: false })).toBe(
      false,
    );
    expect(forceRestrictiveAuditTrail({ countryCode: 'US', existingAccounting: true })).toBe(null);
    expect(qrCodeFlag({ countryCode: 'IN', upiId: 'test@upi' })).toBe(true);
    expect(qrCodeFlag({ countryCode: 'IN', upiId: null })).toBe(false);
    expect(qrCodeFlag({ countryCode: 'US', upiId: 'test@upi' })).toBe(null);
    expect(gstRegisteredEnabled('regular')).toBe(true);
    expect(gstRegisteredEnabled(null)).toBe(false);
  });
});
