import { describe, expect, test } from 'bun:test';

import { getTransactionType, isExemptFromReporting, usesForeignVat } from '../index';

describe('transaction type (account_move.py:699-741)', () => {
  const base = {
    companyCountryCode: 'FR',
    partnerCountryCode: 'FR',
    partnerVat: 'FR23334175221',
    operationType: 'sale' as const,
  };

  test('no operation type means no classification', () => {
    expect(getTransactionType({ ...base, operationType: null })).toBeNull();
  });

  test('a sale without VAT is B2C', () => {
    expect(getTransactionType({ ...base, partnerVat: null })).toBe('b2c');
    expect(getTransactionType({ ...base, partnerVat: 'X' })).toBe('b2c');
    expect(getTransactionType({ ...base, operationType: 'purchase', partnerVat: null })).toBeNull();
  });

  test('domestic B2B is unclassified; anything outside the e-invoicing zones is B2BI', () => {
    expect(getTransactionType(base)).toBeNull();
    expect(
      getTransactionType({ ...base, companyCountryCode: 'GP', partnerCountryCode: 'MQ' }),
    ).toBeNull();
    expect(getTransactionType({ ...base, partnerCountryCode: 'NC' })).toBe('b2bi');
    expect(getTransactionType({ ...base, companyCountryCode: 'GF' })).toBe('b2bi');
    expect(getTransactionType({ ...base, partnerCountryCode: 'BE' })).toBe('b2bi');
  });

  test('a missing partner country uses the deduced code or fails', () => {
    expect(getTransactionType({ ...base, partnerCountryCode: null })).toBeNull();
    expect(
      getTransactionType({ ...base, partnerCountryCode: null, deducedPartnerCountryCode: 'FR' }),
    ).toBeNull();
    expect(
      getTransactionType({ ...base, partnerCountryCode: null, deducedPartnerCountryCode: 'BE' }),
    ).toBe('b2bi');
  });
});

describe('exempt reporting and foreign VAT (account_move.py:588-698)', () => {
  test('only fully exempt product lines are excluded', () => {
    const exempt = {
      taxes: [
        { countryCode: 'FR', taxCategoryCode: 'E', exemptionReasonCode: 'VATEX-FR-CGI261-1' },
      ],
    };
    expect(isExemptFromReporting([exempt])).toBe(true);
    expect(isExemptFromReporting([exempt, exempt])).toBe(true);
    expect(isExemptFromReporting([{ taxes: [] }])).toBe(false);
    expect(isExemptFromReporting([])).toBe(false);
    expect(
      isExemptFromReporting([
        {
          taxes: [{ countryCode: 'FR', taxCategoryCode: 'E', exemptionReasonCode: 'VATEX-EU-132' }],
        },
      ]),
    ).toBe(true);
    expect(
      isExemptFromReporting([
        {
          taxes: [{ countryCode: 'FR', taxCategoryCode: 'E', exemptionReasonCode: 'VATEX-EU-135' }],
        },
      ]),
    ).toBe(true);
    expect(
      isExemptFromReporting([
        {
          taxes: [{ countryCode: 'FR', taxCategoryCode: 'E', exemptionReasonCode: 'VATEX-EU-151' }],
        },
      ]),
    ).toBe(false);
    expect(
      isExemptFromReporting([
        {
          taxes: [
            { countryCode: 'BE', taxCategoryCode: 'E', exemptionReasonCode: 'VATEX-FR-CGI261' },
          ],
        },
      ]),
    ).toBe(false);
    expect(
      isExemptFromReporting([
        { taxes: [{ countryCode: 'FR', taxCategoryCode: 'S', exemptionReasonCode: null }] },
      ]),
    ).toBe(false);
  });

  test('a foreign VAT registration needs a sale, a foreign VAT and another tax country', () => {
    const base = { isSale: true, foreignVat: 'FR123', taxCountryId: 1, companyFiscalCountryId: 2 };
    expect(usesForeignVat(base)).toBe(true);
    expect(usesForeignVat({ ...base, isSale: false })).toBe(false);
    expect(usesForeignVat({ ...base, foreignVat: null })).toBe(false);
    expect(usesForeignVat({ ...base, taxCountryId: 2 })).toBe(false);
  });
});
