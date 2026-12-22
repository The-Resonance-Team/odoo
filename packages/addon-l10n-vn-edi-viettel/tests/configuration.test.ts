import { describe, expect, test } from 'bun:test';

import { checkInvoiceConfiguration, type InvoiceConfigurationInput } from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
// _l10n_vn_edi_check_invoice_configuration (:354-383), with the VN company
// and partner values of test_edi.py setUpClass.

function input(overrides: Partial<InvoiceConfigurationInput> = {}): InvoiceConfigurationInput {
  return {
    company: {
      displayName: 'company_1_data',
      username: 'b',
      password: 'a',
      hasVat: true,
      phone: '6266 1275',
      street: '3 Alley 45 Phan Dinh Phung, Quan Thanh Ward',
      hasState: true,
      hasCountry: true,
    },
    commercialPartner: {
      displayName: 'partner_a',
      phone: '3825 7670',
    },
    symbol: { templateCode: '1/001' },
    moveType: 'out_invoice',
    hasReversedEntry: false,
    reversedEntrySent: false,
    companyCurrencyName: 'VND',
    vnd: { active: true, rate: 0.00004 },
    ...overrides,
  };
}

describe('checkInvoiceConfiguration (account_move.py:354-383)', () => {
  test('a configured invoice has no errors', () => {
    expect(checkInvoiceConfiguration(input())).toEqual([]);
  });

  test('credentials are required', () => {
    const errors = checkInvoiceConfiguration(
      input({ company: { ...input().company, username: null } }),
    );
    expect(errors).toEqual(['SInvoice credentials are missing on company company_1_data.']);
  });

  test('a VAT number is required', () => {
    const errors = checkInvoiceConfiguration(
      input({ company: { ...input().company, hasVat: false } }),
    );
    expect(errors).toEqual(['VAT number is missing on company company_1_data.']);
  });

  test('the invoice symbol and its template are required', () => {
    expect(checkInvoiceConfiguration(input({ symbol: null }))).toEqual([
      'The invoice symbol must be provided.',
    ]);
    expect(checkInvoiceConfiguration(input({ symbol: { templateCode: null } }))).toEqual([
      "The invoice symbol's template must be provided.",
    ]);
  });

  test('a credit note needs a sent reversed entry', () => {
    expect(checkInvoiceConfiguration(input({ moveType: 'out_refund' }))).toEqual([
      'You can only send a credit note linked to a previously sent invoice.',
    ]);
    expect(
      checkInvoiceConfiguration(
        input({ moveType: 'out_refund', hasReversedEntry: true, reversedEntrySent: true }),
      ),
    ).toEqual([]);
    expect(
      checkInvoiceConfiguration(
        input({ moveType: 'out_refund', hasReversedEntry: true, reversedEntrySent: false }),
      ),
    ).toEqual(['You can only send a credit note linked to a previously sent invoice.']);
  });

  test('street, state and country are required', () => {
    const errors = checkInvoiceConfiguration(
      input({ company: { ...input().company, street: null, hasState: false, hasCountry: false } }),
    );
    expect(errors).toEqual([
      'The street, state and country of company company_1_data must be provided.',
    ]);
  });

  test('a non-VND company currency needs an active VND with a rate', () => {
    const base = input({ companyCurrencyName: 'EUR' });
    expect(checkInvoiceConfiguration(base)).toEqual([]);
    expect(checkInvoiceConfiguration({ ...base, vnd: { active: false, rate: 0.00004 } })).toEqual([
      'Please make sure that the VND currency is enabled, and that the exchange rates are set.',
    ]);
    expect(checkInvoiceConfiguration({ ...base, vnd: { active: true, rate: 1 } })).toEqual([
      'Please make sure that the VND currency is enabled, and that the exchange rates are set.',
    ]);
    expect(checkInvoiceConfiguration({ ...base, vnd: null })).toEqual([
      'Please make sure that the VND currency is enabled, and that the exchange rates are set.',
    ]);
  });

  test('the phone checks are unreachable: formatting only leaves digits', () => {
    const errors = checkInvoiceConfiguration(
      input({
        company: { ...input().company, phone: 'call 6266 1275' },
        commercialPartner: { ...input().commercialPartner, phone: 'not-a-phone' },
      }),
    );
    expect(errors).toEqual([]);
  });
});
