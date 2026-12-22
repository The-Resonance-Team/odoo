import { describe, expect, test } from 'bun:test';

import {
  ACCOUNT_INVOICE_REPORT,
  additionalIdentifier,
  companyDetailsWithBrn,
  invoiceReportName,
  MU_INVOICE_REPORT,
} from '@odoo/addon-l10n-mu-account';

describe('invoice report selection (account_move.py:7-12)', () => {
  test('MU chooses the Mauritius VAT invoice template', () => {
    expect(invoiceReportName('MU')).toBe(MU_INVOICE_REPORT);
    expect(MU_INVOICE_REPORT).toBe('l10n_mu_account.report_invoice_document');
  });

  test('anything else keeps the account default', () => {
    for (const code of ['FR', 'mu', 'Mu', '', null, undefined]) {
      expect(invoiceReportName(code)).toBe(ACCOUNT_INVOICE_REPORT);
    }
    expect(ACCOUNT_INVOICE_REPORT).toBe('account.report_invoice_document');
  });
});

describe('company details BRN (base_document_layout.py:10-17)', () => {
  test('MU with an MU_BRN appends it after a line break', () => {
    expect(companyDetailsWithBrn('Port Louis', 'MU', { MU_BRN: 'C12345678' })).toBe(
      'Port Louis<br/> C12345678',
    );
  });

  test('non-MU, missing BRN and empty identifiers leave the details unchanged', () => {
    expect(companyDetailsWithBrn('Port Louis', 'FR', { MU_BRN: 'C12345678' })).toBe('Port Louis');
    expect(companyDetailsWithBrn('Port Louis', 'MU', {})).toBe('Port Louis');
    expect(companyDetailsWithBrn('Port Louis', 'MU', null)).toBe('Port Louis');
    expect(companyDetailsWithBrn('Port Louis', 'MU', { MU_BRN: '' })).toBe('Port Louis');
    expect(companyDetailsWithBrn('Port Louis', null, { MU_BRN: 'C12345678' })).toBe('Port Louis');
  });

  test('the BRN is HTML-escaped like markupsafe', () => {
    expect(companyDetailsWithBrn('', 'MU', { MU_BRN: `&<>'"` })).toBe(
      '<br/> &amp;&lt;&gt;&#39;&#34;',
    );
  });

  test('additionalIdentifier is a plain JSON lookup', () => {
    expect(additionalIdentifier({ MU_BRN: 'C1' }, 'MU_BRN')).toBe('C1');
    expect(additionalIdentifier({ MU_BRN: 'C1' }, 'OTHER')).toBeNull();
    expect(additionalIdentifier(null, 'MU_BRN')).toBeNull();
  });
});
