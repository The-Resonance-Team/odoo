import { describe, expect, test } from 'bun:test';

import { buildEtaBuyer, etaBuyerType, type EtaBuyerInput } from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:231-249 and
// tests/test_payload_builders.py (Odoo 20 @ 67611077d3ee).

describe('_l10n_eg_edi_pos_get_buyer_type (pos_order.py:231-234)', () => {
  test('Egypt or an unknown country is a person, anything else is foreign', () => {
    expect(etaBuyerType('EG')).toBe('P');
    expect(etaBuyerType(null)).toBe('P');
    expect(etaBuyerType(undefined)).toBe('P');
    expect(etaBuyerType('US')).toBe('F');
    expect(etaBuyerType('SA')).toBe('F');
  });
});

describe('_l10n_eg_edi_pos_build_buyer (pos_order.py:236-249)', () => {
  const base: EtaBuyerInput = {
    isRefund: false,
    hasPartner: true,
    commercialPartnerCountryCode: 'EG',
    amountTotal: 10,
    invoicingThreshold: 150000,
    partnerNin: '12345678901234',
    partnerVat: 'EG-VAT',
    partnerName: 'Buyer',
  };

  test('no partner is a bare person block', () => {
    expect(buildEtaBuyer({ ...base, hasPartner: false })).toEqual({ type: 'P', paymentNumber: '' });
  });

  test('a domestic person below the threshold omits id and name', () => {
    // test_domestic_person_below_threshold_omits_vat_and_name
    expect(buildEtaBuyer(base)).toEqual({ type: 'P', paymentNumber: '' });
  });

  test('a domestic person at or above the threshold carries the National ID and name', () => {
    // test_domestic_person_above_threshold_includes_vat_and_name; Odoo uses >=.
    expect(buildEtaBuyer({ ...base, amountTotal: 150000 })).toEqual({
      type: 'P',
      paymentNumber: '',
      id: '12345678901234',
      name: 'Buyer',
    });
    expect(buildEtaBuyer({ ...base, amountTotal: 1, invoicingThreshold: 1 }).id).toBe(
      '12345678901234',
    );
  });

  test('a foreign buyer always carries the VAT and name, whatever the total', () => {
    // test_foreign_partner_buyer_type_f_with_id_and_name
    expect(
      buildEtaBuyer({
        ...base,
        commercialPartnerCountryCode: 'US',
        amountTotal: 0,
        partnerVat: 'US123456',
      }),
    ).toEqual({ type: 'F', paymentNumber: '', id: 'US123456', name: 'Buyer' });
  });

  test('unset id or name becomes the empty string', () => {
    expect(
      buildEtaBuyer({
        ...base,
        amountTotal: 1,
        invoicingThreshold: 1,
        partnerNin: null,
        partnerName: null,
      }),
    ).toEqual({
      type: 'P',
      paymentNumber: '',
      id: '',
      name: '',
    });
  });

  test('a refund carries the original buyer block', () => {
    const originalBuyer = { type: 'F', paymentNumber: '', id: 'US123456', name: 'Original' };
    expect(
      buildEtaBuyer({
        ...base,
        isRefund: true,
        originalBuyer,
        commercialPartnerCountryCode: 'EG',
        partnerNin: 'other',
        partnerName: 'Refund partner',
      }),
    ).toEqual(originalBuyer);
  });

  test('a refund without the original buyer is a programming error', () => {
    expect(() => buildEtaBuyer({ ...base, isRefund: true })).toThrow(
      'A refund buyer block needs the original order buyer.',
    );
  });
});
