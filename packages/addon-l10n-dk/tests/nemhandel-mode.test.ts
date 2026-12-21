import { describe, expect, test } from 'bun:test';

import {
  NEMHANDEL_EDI_MODE_PARAM,
  nemhandelCompanyDetails,
  nemhandelContactEmailDefault,
  nemhandelEdiMode,
  nemhandelPurchaseJournalError,
  nemhandelPurchaseJournalPlan,
  nemhandelRegistrationCvrError,
  nemhandelWebhookEndpoint,
  sanitizeNemhandelIdentifier,
} from '../index';

describe('Nemhandel EDI mode and webhook', () => {
  test('the EDI user mode wins, then the parameter, then prod', () => {
    expect(nemhandelEdiMode({ ediUserMode: 'test', configParam: null })).toBe('test');
    expect(nemhandelEdiMode({ ediUserMode: null, configParam: 'demo' })).toBe('demo');
    expect(nemhandelEdiMode({ ediUserMode: null, configParam: null })).toBe('prod');
    expect(nemhandelEdiMode({ ediUserMode: null, configParam: 'bogus' })).toBe('prod');
    expect(NEMHANDEL_EDI_MODE_PARAM).toBe('l10n_dk.edi.mode');
  });

  test('the webhook endpoint is urljoin(base, /nemhandel/webhook)', () => {
    expect(nemhandelWebhookEndpoint('https://example.com')).toBe(
      'https://example.com/nemhandel/webhook',
    );
    expect(nemhandelWebhookEndpoint('https://example.com/odoo')).toBe(
      'https://example.com/nemhandel/webhook',
    );
  });
});

describe('Nemhandel company details', () => {
  test('the registration payload takes the CVR from the VAT', () => {
    expect(
      nemhandelCompanyDetails({
        displayName: 'My Company',
        vat: 'DK12345674',
        countryCode: 'DK',
        phoneNumber: '+4532123456',
        contactEmail: 'contact@example.com',
        webhookEndpoint: 'https://example.com/nemhandel/webhook',
        webhookToken: 'token',
      }),
    ).toEqual({
      nemhandel_company_name: 'My Company',
      nemhandel_company_cvr: '12345674',
      nemhandel_country_code: 'DK',
      nemhandel_phone_number: '+4532123456',
      nemhandel_contact_email: 'contact@example.com',
      nemhandel_webhook_endpoint: 'https://example.com/nemhandel/webhook',
      nemhandel_webhook_token: 'token',
    });
  });

  test('a missing VAT yields an empty CVR', () => {
    expect(
      nemhandelCompanyDetails({
        displayName: 'X',
        vat: null,
        countryCode: 'DK',
        phoneNumber: null,
        contactEmail: null,
        webhookEndpoint: 'https://example.com/nemhandel/webhook',
        webhookToken: 't',
      }).nemhandel_company_cvr,
    ).toBe('');
  });

  test('registering with a CVR endpoint requires the matching company VAT', () => {
    expect(
      nemhandelRegistrationCvrError({
        identifierType: '0184',
        identifierValue: '12345674',
        companyVat: 'DK12345674',
      }),
    ).toBeNull();
    expect(
      nemhandelRegistrationCvrError({
        identifierType: '0184',
        identifierValue: '11111111',
        companyVat: 'DK12345674',
      }),
    ).toBe('If you try to register with your CVR, please make sure your company has the same VAT');
    expect(
      nemhandelRegistrationCvrError({
        identifierType: '0088',
        identifierValue: '11111111',
        companyVat: 'DK12345674',
      }),
    ).toBeNull();
  });

  test('endpoint values keep only alphanumerics', () => {
    expect(sanitizeNemhandelIdentifier('12-34 56_78')).toBe('12345678');
    expect(sanitizeNemhandelIdentifier('æøå')).toBe('æøå');
    expect(sanitizeNemhandelIdentifier(null)).toBeNull();
    expect(sanitizeNemhandelIdentifier('')).toBe('');
  });
});

describe('Nemhandel company settings', () => {
  test('the purchase journal is searched unless not registered or rejected', () => {
    expect(
      nemhandelPurchaseJournalPlan({ currentJournalId: null, proxyState: 'receiver' }),
    ).toEqual({
      search: true,
      markAsNemhandel: true,
    });
    expect(
      nemhandelPurchaseJournalPlan({ currentJournalId: null, proxyState: 'in_verification' }),
    ).toEqual({ search: true, markAsNemhandel: true });
    expect(
      nemhandelPurchaseJournalPlan({ currentJournalId: null, proxyState: 'not_registered' }),
    ).toEqual({ search: false, markAsNemhandel: false });
    expect(
      nemhandelPurchaseJournalPlan({ currentJournalId: null, proxyState: 'rejected' }),
    ).toEqual({ search: false, markAsNemhandel: false });
    expect(nemhandelPurchaseJournalPlan({ currentJournalId: 5, proxyState: 'receiver' })).toEqual({
      search: false,
      markAsNemhandel: false,
    });
  });

  test('receiving documents needs a purchase journal', () => {
    expect(nemhandelPurchaseJournalError('purchase')).toBeNull();
    expect(nemhandelPurchaseJournalError(null)).toBeNull();
    expect(nemhandelPurchaseJournalError('sale')).toBe(
      'A purchase journal must be used to receive Nemhandel documents.',
    );
  });

  test('the contact email falls back on the company email', () => {
    expect(nemhandelContactEmailDefault({ current: null, companyEmail: 'a@b.dk' })).toBe('a@b.dk');
    expect(nemhandelContactEmailDefault({ current: 'c@d.dk', companyEmail: 'a@b.dk' })).toBe(
      'c@d.dk',
    );
    expect(nemhandelContactEmailDefault({ current: null, companyEmail: null })).toBeNull();
  });
});
