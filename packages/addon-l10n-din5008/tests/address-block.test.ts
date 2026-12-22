import { describe, expect, test } from 'bun:test';

import { addressBlockPlan, companyAddressLine, snailmailRecipient } from '../index';

describe('companyAddressLine', () => {
  test('each part is separated by a bar, the city shares the zip line (din5008_report.xml:56-75)', () => {
    expect(
      companyAddressLine({
        name: 'ACME',
        street: 'Hauptstr. 1',
        street2: 'Hinterhaus',
        zip: '10115',
        city: 'Berlin',
        countryName: 'Germany',
      }),
    ).toBe('ACME | Hauptstr. 1 | Hinterhaus | 10115 Berlin | Germany');
  });

  test('without a zip the city gets its own bar', () => {
    expect(companyAddressLine({ name: 'ACME', street: 'Hauptstr. 1', city: 'Berlin' })).toBe(
      'ACME | Hauptstr. 1 | Berlin',
    );
    expect(companyAddressLine({ city: 'Berlin' })).toBe('| Berlin');
  });

  test('unset parts are omitted', () => {
    expect(companyAddressLine({ name: 'ACME' })).toBe('ACME');
    expect(companyAddressLine({ name: 'ACME', zip: '10115' })).toBe('ACME | 10115');
    expect(companyAddressLine({})).toBe('');
  });
});

describe('addressBlockPlan', () => {
  test('one partner in every role shows no secondary block', () => {
    const plan = addressBlockPlan({
      commercialPartner: { id: 1 },
      invoicePartner: { id: 1 },
      deliveryPartner: { id: 1 },
    });
    expect(plan).toEqual({
      differentPartnerCount: 1,
      showBlock: false,
      showShippingAddress: false,
      showBeneficiary: false,
      showBeneficiaryTaxIdentifier: false,
    });
  });

  test('distinct commercial, invoice and delivery partners show both cells', () => {
    const plan = addressBlockPlan({
      commercialPartner: { id: 1 },
      invoicePartner: { id: 2 },
      deliveryPartner: { id: 3 },
    });
    expect(plan.differentPartnerCount).toBe(3);
    expect(plan.showBlock).toBe(true);
    expect(plan.showShippingAddress).toBe(true);
    expect(plan.showBeneficiary).toBe(true);
  });

  test('duplicate ids count once', () => {
    const plan = addressBlockPlan({
      commercialPartner: { id: 1 },
      invoicePartner: { id: 2 },
      deliveryPartner: { id: 2 },
    });
    expect(plan.differentPartnerCount).toBe(2);
    expect(plan.showShippingAddress).toBe(true);
    expect(plan.showBeneficiary).toBe(true);
  });

  test('a delivery partner equal to the commercial partner is not repeated', () => {
    const plan = addressBlockPlan({
      commercialPartner: { id: 1 },
      invoicePartner: { id: 1 },
      deliveryPartner: { id: 2 },
    });
    expect(plan.showShippingAddress).toBe(true);
    expect(plan.showBeneficiary).toBe(false);
  });

  test('an invoice partner other than the commercial partner shows the beneficiary', () => {
    const plan = addressBlockPlan({
      commercialPartner: { id: 1 },
      invoicePartner: { id: 2 },
      deliveryPartner: null,
    });
    expect(plan.differentPartnerCount).toBe(2);
    expect(plan.showShippingAddress).toBe(false);
    expect(plan.showBeneficiary).toBe(true);
  });

  test('the beneficiary VAT identifier follows the commercial VAT', () => {
    expect(
      addressBlockPlan({
        commercialPartner: { id: 1, vat: 'DE123' },
        invoicePartner: { id: 2 },
      }).showBeneficiaryTaxIdentifier,
    ).toBe(true);
    expect(
      addressBlockPlan({
        commercialPartner: { id: 1, vat: null },
        invoicePartner: { id: 2 },
      }).showBeneficiaryTaxIdentifier,
    ).toBe(false);
    expect(
      addressBlockPlan({
        commercialPartner: { id: 1, vat: 'DE123' },
        invoicePartner: { id: 1 },
      }).showBeneficiaryTaxIdentifier,
    ).toBe(false);
  });

  test('no partners at all', () => {
    expect(addressBlockPlan({}).differentPartnerCount).toBe(0);
  });
});

describe('snailmailRecipient', () => {
  test('the delivery partner wins, then the invoice partner (din5008_report.xml:96)', () => {
    expect(snailmailRecipient({ id: 2 }, { id: 1 })).toEqual({ id: 2 });
    expect(snailmailRecipient(null, { id: 1 })).toEqual({ id: 1 });
    expect(snailmailRecipient(undefined, undefined)).toBeNull();
  });
});
