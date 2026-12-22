import { describe, expect, test } from 'bun:test';

import {
  ERROR_MESSAGE,
  INVALID_OTP_MESSAGE,
  SANDBOX_AUTH,
  UNKNOWN_CSID_ERROR,
  ZATCA_API_URLS,
  COMPLIANCE_FILES,
  JSON_DECODE_ERROR,
  MIXED_UP_CLEARANCE_REPORTING_MESSAGE,
  apiHeaders,
  authorizationHeader,
  badRequestError,
  ccsidRequestError,
  chainSequenceVals,
  clearanceUrl,
  complianceCountryError,
  csidError,
  isSuccessfulResponse,
  joinZatcaUrl,
  otpDefault,
  otpValidatePlan,
  pcsidValidityError,
  productionCsidAction,
  readyToSubmitEInvoices,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_journal.py:19-44,
// 96-108,132-151,216-256,383-390,495-499,537-597,640-656 and
// wizard/l10n_sa_edi_otp_wizard.py:17-28.

describe('API constants (account_journal.py:19-31,640-648)', () => {
  test('the three ZATCA modes and the endpoint map', () => {
    expect(ZATCA_API_URLS.sandbox).toBe(
      'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal/',
    );
    expect(ZATCA_API_URLS.preprod).toContain('/simulation/');
    expect(ZATCA_API_URLS.prod).toContain('/core/');
    expect(ZATCA_API_URLS.apis).toEqual({
      ccsid: 'compliance',
      pcsid: 'production/csids',
      compliance: 'compliance/invoices',
      reporting: 'invoices/reporting/single',
      clearance: 'invoices/clearance/single',
    });
  });

  test('the compliance fixture list and response messages', () => {
    expect(COMPLIANCE_FILES).toEqual([
      'standard/invoice.xml',
      'standard/credit.xml',
      'standard/debit.xml',
      'simplified/invoice.xml',
      'simplified/credit.xml',
      'simplified/debit.xml',
    ]);
    expect(MIXED_UP_CLEARANCE_REPORTING_MESSAGE).toBe(
      'Clearance and reporting seem to have been mixed up. ',
    );
    expect(JSON_DECODE_ERROR).toBe('JSON response from ZATCA could not be decoded');
  });

  test('base headers', () => {
    expect(apiHeaders()).toEqual({
      'Content-Type': 'application/json',
      'Accept-Language': 'en',
      'Accept-Version': 'V2',
    });
  });

  test('a URL joins the mode base and the API path', () => {
    expect(joinZatcaUrl('sandbox', ZATCA_API_URLS.apis.ccsid)).toBe(
      'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal/compliance',
    );
  });
});

describe('authorization (account_journal.py:650-656)', () => {
  test('Basic base64 of token:secret', () => {
    expect(authorizationHeader({ binarySecurityToken: 'abc', secret: 'def' })).toBe(
      'Basic YWJjOmRlZg==',
    );
  });

  test('the sandbox credentials are the shared Odoo ones', () => {
    expect(SANDBOX_AUTH.secret).toBe('Xlj15LyMCgSC66ObnEO/qVPfhSbs3kDTjWnGheYhfSs=');
    expect(SANDBOX_AUTH.binarySecurityToken.length).toBeGreaterThan(1000);
  });
});

describe('CSID response errors (account_journal.py:132-151)', () => {
  test('an error field wins', () => {
    expect(csidError({ error: 'boom', binarySecurityToken: 't' })).toBe('boom');
  });

  test('the errors list is joined with a leading break', () => {
    expect(csidError({ errors: [{ message: 'one' }, 'two'] })).toBe(' <br/>one <br/>- two');
  });

  test('an error type or status uses the message, else the unknown message', () => {
    expect(csidError({ type: 'ERROR', message: 'typed' })).toBe('typed');
    expect(csidError({ status: 'error' })).toBe(UNKNOWN_CSID_ERROR);
  });

  test('a response without a security token is unknown, a token is no error', () => {
    expect(csidError({})).toBe(UNKNOWN_CSID_ERROR);
    expect(csidError({ binarySecurityToken: 't' })).toBe('');
  });
});

describe('bad request responses (account_journal.py:568-597)', () => {
  test('validation results with error messages keep the whole payload', () => {
    const data = { validationResults: { errorMessages: [{ code: 'X' }] } };
    expect(badRequestError({ statusCode: 400, reason: 'Bad Request', data })).toEqual({
      error: '<b>[400]</b>Invoice submission to ZATCA returned errors',
      blockingLevel: 'error',
      jsonErrors: data,
    });
  });

  test('validation results without error messages use the HTTP reason', () => {
    expect(
      badRequestError({ statusCode: 400, reason: 'Bad Request', data: { validationResults: {} } }),
    ).toEqual({ error: '<b>[400]</b>Bad Request', blockingLevel: 'error' });
  });

  test('an errors list is joined', () => {
    expect(badRequestError({ statusCode: 401, data: { errors: [{ message: 'a' }, 'b'] } })).toEqual(
      { error: '\n\t- a\n\t- b' },
    );
  });

  test('otherwise the response error is kept', () => {
    expect(badRequestError({ statusCode: 500, data: { error: 'server' } })).toEqual({
      error: 'server',
    });
  });
});

describe('response and endpoint decisions (account_journal.py:495-566)', () => {
  test('a successful response is ok or a 409', () => {
    expect(isSuccessfulResponse({ ok: true, statusCode: 200 })).toBe(true);
    expect(isSuccessfulResponse({ ok: false, statusCode: 409 })).toBe(true);
    expect(isSuccessfulResponse({ ok: false, statusCode: 500 })).toBe(false);
  });

  test('simplified invoices are reported, others cleared', () => {
    expect(clearanceUrl('simplified')).toBe('reporting');
    expect(clearanceUrl('tax')).toBe('clearance');
  });

  test('the chain sequence is gapless and journal-scoped', () => {
    expect(chainSequenceVals({ id: 7, name: 'Customer Invoices' })).toEqual({
      name: 'ZATCA journal entry sequence for Journal Customer Invoices (id: 7)',
      code: 'l10n_sa_edi.account.move.7',
      implementation: 'no_gap',
    });
  });

  test('a production CSID is enough to submit', () => {
    expect(readyToSubmitEInvoices('{}')).toBe(true);
    expect(readyToSubmitEInvoices('')).toBe(false);
    expect(readyToSubmitEInvoices(null)).toBe(false);
  });
});

describe('certificate lifecycle (account_journal.py:216-256,537-559)', () => {
  const now = new Date('2025-01-01T00:00:00Z');

  test('no production CSID requests one', () => {
    expect(productionCsidAction({ hasProductionCsid: false, validity: null, now })).toEqual({
      action: 'request',
    });
  });

  test('an expired production CSID is renewed', () => {
    expect(
      productionCsidAction({
        hasProductionCsid: true,
        validity: new Date('2024-12-31T00:00:00Z'),
        now,
      }),
    ).toEqual({ action: 'renew' });
  });

  test('a valid production CSID cannot be renewed', () => {
    const result = productionCsidAction({
      hasProductionCsid: true,
      validity: new Date('2025-06-01T00:00:00Z'),
      now,
    });
    expect(result.action).toBe('error');
    if (result.action === 'error') {
      expect(result.message).toContain('can only be renewed upon expiry');
    }
  });

  test('an invalid certificate blocks outside sandbox', () => {
    expect(pcsidValidityError(false, 'prod')).toBe(
      'The Journal is not valid anymore. Please Renew it.',
    );
    expect(pcsidValidityError(false, 'sandbox')).toBeNull();
    expect(pcsidValidityError(true, 'prod')).toBeNull();
  });
});

describe('onboarding guards (account_journal.py:282-283,415-430; wizard:17-28)', () => {
  test('an OTP is required, then a CSR', () => {
    expect(ccsidRequestError({ otp: null, hasCsr: true })).toBe(INVALID_OTP_MESSAGE);
    expect(ccsidRequestError({ otp: '123', hasCsr: false })).toBe(ERROR_MESSAGE);
    expect(ccsidRequestError({ otp: '123', hasCsr: true })).toBeNull();
  });

  test('the sandbox pre-fills the OTP', () => {
    expect(otpDefault('sandbox', false)).toBe('123345');
    expect(otpDefault('sandbox', true)).toBe('123456');
    expect(otpDefault('prod', false)).toBeNull();
  });

  test('the wizard validates the OTP and decides renew or onboard', () => {
    expect(otpValidatePlan(null, false)).toEqual({
      kind: 'error',
      message: 'Please provide an OTP to complete the onboarding process',
    });
    expect(otpValidatePlan('123', false)).toEqual({ kind: 'onboard' });
    expect(otpValidatePlan('123', true)).toEqual({ kind: 'renew' });
  });

  test('compliance checks require a Saudi journal company', () => {
    expect(complianceCountryError('SA', 'Co')).toBeNull();
    expect(complianceCountryError('DE', 'Co')).toBe(
      "Please change the (Co)'s country to Saudi Arabia and try again.",
    );
  });
});
