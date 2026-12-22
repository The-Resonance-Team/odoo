import { describe, expect, test } from 'bun:test';

import {
  E_INVOICING_ZONES,
  SALE_MOVE_TYPES,
  getTerritoryType,
  isEInvoicingTerritory,
  isLatePaymentPenaltiesApplicable,
  latePaymentPenaltiesApplicableForCountry,
} from '@odoo/addon-l10n-fr-pdp-penalty-rate';

describe('French territory classification', () => {
  test('classifies the e-invoicing DROM and metropolitan France', () => {
    expect(getTerritoryType('FR')).toBe('metro');
    expect(getTerritoryType('GP')).toBe('drom_einvoicing');
    expect(getTerritoryType('MQ')).toBe('drom_einvoicing');
    expect(getTerritoryType('RE')).toBe('drom_einvoicing');
  });

  test('classifies e-reporting DROM and collectivities', () => {
    expect(getTerritoryType('GF')).toBe('drom_ereporting');
    expect(getTerritoryType('YT')).toBe('drom_ereporting');
    expect(getTerritoryType('BL')).toBe('com');
    expect(getTerritoryType('NC')).toBe('com');
  });

  test('is case-insensitive and returns null for unknown or empty codes', () => {
    expect(getTerritoryType('fr')).toBe('metro');
    expect(getTerritoryType('BE')).toBeNull();
    expect(getTerritoryType('')).toBeNull();
    expect(getTerritoryType(null)).toBeNull();
  });

  test('only metro and e-invoicing DROM are in the zone set', () => {
    expect([...E_INVOICING_ZONES].sort()).toEqual(['drom_einvoicing', 'metro']);
    expect(isEInvoicingTerritory('metro')).toBe(true);
    expect(isEInvoicingTerritory('drom_einvoicing')).toBe(true);
    expect(isEInvoicingTerritory('drom_ereporting')).toBe(false);
    expect(isEInvoicingTerritory('com')).toBe(false);
    expect(isEInvoicingTerritory(null)).toBe(false);
  });

  // Transcribed from test_rate_is_not_applied_outside_e_invoicing_scope
  // (tests/test_late_payment_penalties.py:393-405).
  test('the company flag follows the fiscal country', () => {
    expect(latePaymentPenaltiesApplicableForCountry('FR')).toBe(true);
    expect(latePaymentPenaltiesApplicableForCountry('GP')).toBe(true);
    expect(latePaymentPenaltiesApplicableForCountry('GF')).toBe(false);
  });
});

describe('isLatePaymentPenaltiesApplicable', () => {
  const postedInvoice = {
    state: 'posted',
    moveType: 'out_invoice',
    companyApplicable: true,
  };

  test('posted sale documents qualify', () => {
    expect(isLatePaymentPenaltiesApplicable(postedInvoice)).toBe(true);
    expect(
      isLatePaymentPenaltiesApplicable({
        ...postedInvoice,
        moveType: 'out_refund',
      }),
    ).toBe(true);
  });

  test('draft moves and receipts do not qualify', () => {
    expect(isLatePaymentPenaltiesApplicable({ ...postedInvoice, state: 'draft' })).toBe(false);
    expect(
      isLatePaymentPenaltiesApplicable({
        ...postedInvoice,
        moveType: 'out_receipt',
      }),
    ).toBe(false);
  });

  test('purchase documents do not qualify', () => {
    expect(
      isLatePaymentPenaltiesApplicable({
        ...postedInvoice,
        moveType: 'in_invoice',
      }),
    ).toBe(false);
  });

  test('the company must be in scope', () => {
    expect(
      isLatePaymentPenaltiesApplicable({
        ...postedInvoice,
        companyApplicable: false,
      }),
    ).toBe(false);
  });

  test('sale types exclude receipts', () => {
    expect([...SALE_MOVE_TYPES]).toEqual(['out_invoice', 'out_refund']);
  });
});
