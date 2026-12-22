import { describe, expect, test } from 'bun:test';

import {
  collectZatcaAlerts,
  exportSimplifiedAlert,
  type AlertMoveRef,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_move.py:50-156 and
// account_move_send.py:15-30. The conditions and messages are transcribed
// from the source; the ORM actions become record id lists.

function move(overrides: Partial<AlertMoveRef> = {}): AlertMoveRef {
  return {
    id: 1,
    companyId: 10,
    journalId: 20,
    countryCode: 'SA',
    state: 'posted',
    isSaleDocument: true,
    phase2Applicable: true,
    commercialPartnerId: 30,
    commercialPartnerIsCompanyPartner: false,
    productLines: [{ id: 11, displayType: 'product', productType: 'consu', hasTaxes: true }],
    invoiceDate: '2022-09-05',
    todayRiyadh: '2022-09-05',
    showReason: false,
    reason: null,
    hasBillingReference: false,
    invoiceType: 'tax',
    transactionTypeCodes: [],
    supplyEndDate: null,
    deliveryDate: '2022-09-05',
    commercialPartner: { scheme: 'CRN', number: '3535', vat: '311111111111113' },
    journalReady: true,
    companyHasPrivateKey: true,
    companyOrganizationUnitValid: true,
    ...overrides,
  };
}

describe('ZATCA move alerts (account_move.py:50-156)', () => {
  test('a valid move has no alert', () => {
    expect(collectZatcaAlerts([move()])).toEqual([]);
  });

  test('an invalid company VAT comes first', () => {
    const alerts = collectZatcaAlerts([move({ companyOrganizationUnitValid: false })]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_company_vat_invalid']);
    expect(alerts[0].recordIds).toEqual([10]);
    expect(alerts[0].message).toContain('BR-KSA-39 and BR-KSA-40');
  });

  test('supplier and buyer being the same partner', () => {
    const alerts = collectZatcaAlerts([move({ commercialPartnerIsCompanyPartner: true })]);
    expect(alerts).toMatchObject([{ key: 'l10n_sa_edi_invalid_partner', recordIds: [1] }]);
  });

  test('a product line without tax, but not a combo product', () => {
    const alerts = collectZatcaAlerts([
      move({
        productLines: [
          { id: 11, displayType: 'product', productType: 'combo', hasTaxes: false },
          { id: 12, displayType: 'product', productType: 'consu', hasTaxes: false },
          { id: 13, displayType: 'line_section', productType: 'consu', hasTaxes: false },
        ],
      }),
    ]);
    expect(alerts).toMatchObject([{ key: 'l10n_sa_edi_no_tax_lines', recordIds: [1] }]);
  });

  test('a future invoice date in Riyadh', () => {
    const alerts = collectZatcaAlerts([
      move({ invoiceDate: '2022-09-06', todayRiyadh: '2022-09-05' }),
    ]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_invalid_date_moves']);
  });

  test('a shown reason must be set', () => {
    const alerts = collectZatcaAlerts([
      move({ showReason: true, reason: null, hasBillingReference: true }),
    ]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_empty_reason_moves']);
  });

  test('a shown reason needs a billing reference', () => {
    const alerts = collectZatcaAlerts([
      move({ showReason: true, reason: 'BR-KSA-17-reason-5', hasBillingReference: false }),
    ]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_invalid_ref_moves']);
  });

  test('a simplified summary needs a supply end date', () => {
    const alerts = collectZatcaAlerts([
      move({ invoiceType: 'simplified', transactionTypeCodes: ['summary'], supplyEndDate: null }),
    ]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_empty_supply_end_date']);
  });

  test('the supply end date cannot precede the delivery date', () => {
    const alerts = collectZatcaAlerts([
      move({ supplyEndDate: '2022-09-01', deliveryDate: '2022-09-05' }),
    ]);
    expect(alerts.map((alert) => alert.key)).toEqual(['l10n_sa_edi_invalid_supply_end_date']);
  });

  test('HEA or EDU taxes require a NAT identification', () => {
    const alerts = collectZatcaAlerts([
      move({
        commercialPartner: { scheme: 'CRN', number: '1', vat: '3111' },
        productLines: [
          {
            id: 11,
            displayType: 'product',
            productType: 'consu',
            hasTaxes: true,
            taxExemptionReasonCodes: ['VATEX-SA-HEA'],
          },
        ],
      }),
    ]);
    expect(alerts).toMatchObject([
      { key: 'l10n_sa_edi_invalid_scheme_customers', recordIds: [30] },
    ]);
    expect(
      collectZatcaAlerts([
        move({
          commercialPartner: { scheme: 'NAT', number: '1076543210', vat: '3111' },
          productLines: [
            {
              id: 11,
              displayType: 'product',
              productType: 'consu',
              hasTaxes: true,
              taxExemptionReasonCodes: ['VATEX-SA-EDU'],
            },
          ],
        }),
      ]),
    ).toEqual([]);
  });

  test('a TIN scheme requires the VAT number', () => {
    const alerts = collectZatcaAlerts([
      move({ commercialPartner: { scheme: 'TIN', number: '1', vat: null } }),
    ]);
    expect(alerts).toMatchObject([{ key: 'l10n_sa_edi_empty_vat_customers', recordIds: [30] }]);
  });

  test('journals must be onboarded and companies must have a key', () => {
    const alerts = collectZatcaAlerts([
      move({ id: 1, journalId: 20, journalReady: false, companyHasPrivateKey: false }),
      move({
        id: 2,
        journalId: 21,
        journalReady: false,
        companyId: 11,
        companyHasPrivateKey: false,
      }),
    ]);
    expect(alerts.map((alert) => [alert.key, alert.recordIds])).toEqual([
      ['l10n_sa_edi_journals_not_onboarded', [20, 21]],
      ['l10n_sa_edi_company_key_invalid', [10, 11]],
    ]);
  });

  test('moves outside phase 2 are skipped, but still count for the company VAT', () => {
    const alerts = collectZatcaAlerts([
      move({ phase2Applicable: false, commercialPartnerIsCompanyPartner: true }),
    ]);
    expect(alerts).toEqual([]);
  });
});

describe('export transaction type on a simplified invoice (account_move_send.py:15-30)', () => {
  test('is refused', () => {
    expect(
      exportSimplifiedAlert({
        hasSaEdi: true,
        invoiceType: 'simplified',
        transactionTypeCodes: ['export'],
        moveIds: [1, 2],
      }),
    ).toMatchObject({
      key: 'l10n_sa_edi_invalid_invoice_type',
      message:
        'Export Transaction Type with the Simplified Invoice Type is not permitted as per ZATCA rules.',
      recordIds: [1, 2],
    });
  });

  test('is allowed for a tax invoice or without the export type', () => {
    expect(
      exportSimplifiedAlert({
        hasSaEdi: true,
        invoiceType: 'tax',
        transactionTypeCodes: ['export'],
        moveIds: [1],
      }),
    ).toBeNull();
    expect(
      exportSimplifiedAlert({
        hasSaEdi: false,
        invoiceType: 'simplified',
        transactionTypeCodes: ['export'],
        moveIds: [1],
      }),
    ).toBeNull();
  });
});
