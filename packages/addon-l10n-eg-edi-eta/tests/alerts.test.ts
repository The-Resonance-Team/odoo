import { describe, expect, test } from 'bun:test';

import {
  getEtaAlerts,
  type EtaAlertMove,
  type EtaAlertOptions,
  type EtaAlertPartner,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:254-445
// (Odoo 20 @ 67611077d3ee). Odoo filters recordsets; the rewrite receives the
// same field values as plain objects and returns the alert keys and messages.
const partner: EtaAlertPartner = {
  name: 'partner_a',
  street: '12th dec. street',
  city: 'Iswan',
  countryCode: 'EG',
  buildingNo: '12',
  vat: '123456789',
  commercialCountryCode: 'EG',
  commercialIsCompany: true,
};

const branch: EtaAlertPartner = {
  ...partner,
  name: 'branch partner',
  buildingNo: '10',
  vat: '456789123',
};

const line = {
  displayType: 'product',
  hasTax: true,
  product: { etaCode: null, barcode: '1KGS1TEST', type: 'consu', weight: 0.1 },
  name: 'product_a',
};

function move(overrides: Partial<EtaAlertMove> = {}): EtaAlertMove {
  return {
    company: { apiMode: 'production', clientIdentifier: 'id', clientSecret: 'secret' },
    journal: { branch, activityTypeCode: '8121', branchIdentifier: '0' },
    partner,
    invoiceDate: '2022-03-15',
    deliveryDate: '2022-03-15',
    lines: [line],
    isExport: false,
    documentType: 'i',
    origin: null,
    isSigned: true,
    ...overrides,
  };
}

const options: EtaAlertOptions = { today: '2022-03-16' };
const keys = (moves: EtaAlertMove[], opts = options): string[] =>
  getEtaAlerts(moves, opts).map((a) => a.key);

describe('getEtaAlerts (account_move.py:254-445)', () => {
  test('a fully configured Egyptian invoice has no alert', () => {
    expect(getEtaAlerts([move()], options)).toEqual([]);
  });

  test('company credentials are required outside demo mode', () => {
    expect(keys([move({ company: { apiMode: 'production', clientIdentifier: 'id' } })])).toEqual([
      'eg_eta_edi_no_client_id_secret',
    ]);
    expect(keys([move({ company: { apiMode: 'demo' } })])).toEqual([]);
  });

  test('issuer branch, receiver and journal configuration', () => {
    expect(
      keys([move({ journal: { ...move().journal, branch: { ...branch, buildingNo: null } } })]),
    ).toEqual(['eg_eta_edi_missing_company_address']);
    expect(keys([move({ partner: { ...partner, vat: null } })])).toEqual([
      'eg_eta_edi_missing_partner_address',
    ]);
    expect(
      keys([move({ journal: { branch, activityTypeCode: null, branchIdentifier: '0' } })]),
    ).toEqual(['eg_eta_edi_journal_not_configured']);
  });

  test('a future invoice date', () => {
    expect(keys([move({ invoiceDate: '2022-03-17' })])).toEqual([
      'eg_eta_edi_moves_with_future_dates',
    ]);
    expect(keys([move({ invoiceDate: '2022-03-16' })])).toEqual([]);
  });

  test('product lines need a tax, a product and a code, and names are limited to 500', () => {
    expect(keys([move({ lines: [{ ...line, hasTax: false }] })])).toEqual([
      'eg_eta_edi_no_tax_lines',
    ]);
    expect(keys([move({ lines: [{ ...line, product: null }] })])).toEqual([
      'eg_eta_edi_lines_without_product',
    ]);
    expect(
      keys([move({ lines: [{ ...line, product: { ...line.product, barcode: null } }] })]),
    ).toEqual(['eg_eta_edi_lines_without_product']);
    expect(keys([move({ lines: [{ ...line, name: 'x'.repeat(500) }] })])).toEqual([]);
    expect(keys([move({ lines: [{ ...line, name: 'x'.repeat(501) }] })])).toEqual([
      'eg_eta_edi_lines_with_invalid_name',
    ]);
  });

  test('the product-code alert overwrites the line alert under the same key', () => {
    const alerts = getEtaAlerts(
      [
        move({
          lines: [
            { ...line, product: null },
            { ...line, product: { ...line.product, barcode: null } },
          ],
        }),
      ],
      options,
    );
    expect(alerts.map((a) => a.key)).toEqual(['eg_eta_edi_lines_without_product']);
    expect(alerts[0]!.message).toContain('barcode or ETA Item code');
  });

  test('section and note lines are ignored', () => {
    expect(
      keys([
        move({
          lines: [
            { displayType: 'line_section', hasTax: false, product: null, name: 'x'.repeat(501) },
          ],
        }),
      ]),
    ).toEqual([]);
  });

  test('an unsigned invoice is an alert unless the check is disabled', () => {
    expect(keys([move({ isSigned: false })])).toEqual(['eg_eta_edi_moves_not_signed']);
    expect(keys([move({ isSigned: false })], { ...options, checkIsInvoiceSigned: false })).toEqual(
      [],
    );
  });

  test('export moves need positive weights and a delivery date', () => {
    expect(
      keys(
        [move({ isExport: true, lines: [{ ...line, product: { ...line.product, weight: 0 } }] })],
        {
          ...options,
          hasUomGroup: true,
        },
      ),
    ).toEqual(['eg_eta_edi_export_products_with_invalid_weight']);
    const withoutUom = getEtaAlerts(
      [move({ isExport: true, lines: [{ ...line, product: { ...line.product, weight: 0 } }] })],
      { ...options, hasUomGroup: false },
    );
    expect(withoutUom[0]!.message).toContain('enable the use of Units of Measure');
    expect(keys([move({ isExport: true, deliveryDate: null })])).toEqual([
      'eg_eta_edi_export_no_delivery_date',
    ]);
  });

  test('export notes need their origin, and the origin must be sent', () => {
    expect(keys([move({ isExport: true, documentType: 'ec', origin: null })])).toEqual([
      'eg_eta_edi_export_note_without_origin',
    ]);
    expect(keys([move({ isExport: true, documentType: 'ed', origin: { uuid: null } })])).toEqual([
      'eg_eta_edi_export_origin_not_sent',
    ]);
    expect(keys([move({ isExport: true, documentType: 'ec', origin: { uuid: 'U' } })])).toEqual([]);
  });

  test('alerts keep Odoo insertion order', () => {
    expect(
      keys([
        move({
          company: { apiMode: 'production' },
          partner: { ...partner, vat: null },
          invoiceDate: '2099-01-01',
          isSigned: false,
          lines: [{ ...line, hasTax: false }],
        }),
      ]),
    ).toEqual([
      'eg_eta_edi_no_client_id_secret',
      'eg_eta_edi_missing_partner_address',
      'eg_eta_edi_moves_with_future_dates',
      'eg_eta_edi_no_tax_lines',
      'eg_eta_edi_moves_not_signed',
    ]);
  });
});
