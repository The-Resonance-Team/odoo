import { describe, expect, test } from 'bun:test';

import {
  companyExportCheck,
  exportDataCheck,
  getFacturaeAlerts,
  partnerExportCheck,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:173-181,
// res_partner.py:78-88, res_company.py:11-35 and account_move_send.py:49-62
// (Odoo 20 @ 67611077d3ee).

describe('partnerExportCheck (res_partner.py:78-88)', () => {
  test('a company or a partner with a VAT number passes', () => {
    expect(
      partnerExportCheck([
        { id: 1, isCompany: true, vat: null },
        { id: 2, isCompany: false, vat: 'BE0477472701' },
      ]),
    ).toEqual({});
  });

  test('neither company nor VAT reports one danger with the invalid ids', () => {
    expect(
      partnerExportCheck([
        { id: 1, isCompany: true, vat: null },
        { id: 2, isCompany: false, vat: null },
        { id: 3, isCompany: false, vat: 'P2813400E' },
      ]),
    ).toEqual({
      l10n_es_edi_facturae_partner_check: {
        level: 'danger',
        message: 'Partner must be a company or have a VAT number',
        actionText: 'View Partner(s)',
        action: { name: 'Check Partner(s)', recordIds: [2] },
      },
    });
  });
});

describe('companyExportCheck (res_company.py:11-35)', () => {
  test('a company with a currency and a certificate passes', () => {
    expect(
      companyExportCheck([{ id: 1, currencyCode: 'EUR', hasFacturaeCertificate: true }]),
    ).toEqual({});
  });

  test('a missing currency and certificate produce the two errors', () => {
    expect(
      companyExportCheck([{ id: 7, currencyCode: null, hasFacturaeCertificate: false }]),
    ).toEqual({
      l10n_es_edi_facturae_company_currency_check: {
        level: 'danger',
        message: "The company's currency must be set to Euro (€).",
        actionText: 'View Company(s)',
        action: { name: 'Check Company Data', recordIds: [7] },
      },
      l10n_es_edi_company_facturae_certificate_check: {
        level: 'danger',
        message: 'Company must have a valid Factura-e certificate configured.',
        actionText: 'View Certificate(s)',
        action: {
          name: 'Settings',
          type: 'ir.actions.act_url',
          target: 'self',
          url: '/odoo/settings#certificates_settings',
        },
      },
    });
  });

  test('Odoo checks that a currency is set, not that it is EUR', () => {
    expect(
      companyExportCheck([{ id: 7, currencyCode: 'USD', hasFacturaeCertificate: true }]),
    ).toEqual({});
  });
});

describe('exportDataCheck (account_move.py:173-181)', () => {
  test('merges the company and partner errors and dedupes by id', () => {
    const company = { id: 1, currencyCode: null, hasFacturaeCertificate: true };
    const partner = { id: 2, isCompany: false, vat: null };
    const errors = exportDataCheck([company, company], [partner, partner]);
    expect(Object.keys(errors).sort()).toEqual([
      'l10n_es_edi_facturae_company_currency_check',
      'l10n_es_edi_facturae_partner_check',
    ]);
    expect(errors.l10n_es_edi_facturae_company_currency_check?.action.recordIds).toEqual([1]);
    expect(errors.l10n_es_edi_facturae_partner_check?.action.recordIds).toEqual([2]);
  });

  test('records without an id are not dropped', () => {
    const errors = exportDataCheck([{ currencyCode: null, hasFacturaeCertificate: true }], []);
    expect(errors.l10n_es_edi_facturae_company_currency_check?.action.recordIds).toEqual([]);
  });
});

describe('getFacturaeAlerts (account_move_send.py:49-62)', () => {
  test('only the selected moves are checked', () => {
    const selected = {
      selected: true,
      company: { id: 1, currencyCode: null, hasFacturaeCertificate: true },
      partner: { id: 2, isCompany: true, vat: null },
    };
    const notSelected = {
      selected: false,
      company: { id: 3, currencyCode: null, hasFacturaeCertificate: false },
      partner: { id: 4, isCompany: false, vat: null },
    };
    const alerts = getFacturaeAlerts([selected, notSelected]);
    expect(Object.keys(alerts)).toEqual(['l10n_es_edi_facturae_company_currency_check']);
  });

  test('no selected move is no alert', () => {
    expect(getFacturaeAlerts([])).toEqual({});
  });
});
