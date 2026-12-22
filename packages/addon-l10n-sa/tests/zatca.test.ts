import { describe, expect, test } from 'bun:test';

import {
  ADJUSTMENT_REASONS,
  SaError,
  buildZatcaPhase1Qr,
  computeQrCodeStr,
  defaultShowL10nSaReason,
  encodeQrField,
  isPhase1Applicable,
  isoFormatAsiaRiyadhDate,
  type ZatcaQrInput,
} from '@odoo/addon-l10n-sa';

// Ported from odoo-old/addons/l10n_sa/models/zatca_mixin.py (Odoo 20 @
// 67611077d3ee). The QR vector is the Phase 1 TLV payload:
//   01 17 "My Saudi Arabia Company"
//   02 0f "399999999900003"
//   03 13 "2026-06-15T17:00:00"
//   04 07 "1150.50"
//   05 06 "150.07"
// (14:00 UTC is 17:00 in Asia/Riyadh. 150.075 formats as "150.07": float_repr
// rounds only to decide zero and then applies "%.2f" to the binary value,
// odoo/tools/float_utils.py:313-329.)
const qrInput: ZatcaQrInput = {
  companyDisplayName: 'My Saudi Arabia Company',
  companyVat: '399999999900003',
  confirmationDatetime: new Date(Date.UTC(2026, 5, 15, 14, 0, 0)),
  totals: { totalAmount: 1150.5, totalTax: 150.075 },
};
const GOLDEN_QR =
  'ARdNeSBTYXVkaSBBcmFiaWEgQ29tcGFueQIPMzk5OTk5OTk5OTAwMDAzAxMyMDI2LTA2LTE1VDE3OjAwOjAwBAcxMTUwLjUwBQYxNTAuMDc=';

describe('ZATCA adjustment reasons (zatca_mixin.py:6-14)', () => {
  test('keeps the five reason codes and labels', () => {
    expect(ADJUSTMENT_REASONS).toHaveLength(5);
    expect(ADJUSTMENT_REASONS[0]).toEqual({
      value: 'BR-KSA-17-reason-1',
      label:
        'Cancellation or suspension of the supplies after its occurrence either wholly or partially',
    });
    expect(ADJUSTMENT_REASONS[4]).toEqual({
      value: 'BR-KSA-17-reason-5',
      label: "In case of change in Seller's or Buyer's information",
    });
  });
});

describe('_get_iso_format_asia_riyadh_date (zatca_mixin.py:76-77)', () => {
  test('builds the strftime pattern with the requested separator', () => {
    expect(isoFormatAsiaRiyadhDate()).toBe('%Y-%m-%d %H:%M:%S');
    expect(isoFormatAsiaRiyadhDate('T')).toBe('%Y-%m-%dT%H:%M:%S');
  });
});

describe('get_qr_encoding (zatca_mixin.py:43-48)', () => {
  test('writes tag, UTF-8 byte length and bytes', () => {
    expect([...encodeQrField(1, 'AB')]).toEqual([1, 2, 65, 66]);
    // Arabic is two UTF-8 bytes per code point: four code points, eight bytes.
    const arabic = encodeQrField(4, 'شركة');
    expect(arabic[0]).toBe(4);
    expect(arabic[1]).toBe(8);
    expect(new TextDecoder().decode(arabic.slice(2))).toBe('شركة');
  });

  test('a field longer than one length byte fails', () => {
    let thrown: unknown;
    try {
      encodeQrField(1, 'x'.repeat(256));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(SaError);
    expect((thrown as SaError).code).toBe('qr_field_too_long');
  });
});

describe('_l10n_sa_is_phase_1_applicable (zatca_mixin.py:72-74)', () => {
  test('needs a Saudi country, a confirmation datetime and a company VAT', () => {
    const base = {
      countryCode: 'SA',
      confirmationDatetime: qrInput.confirmationDatetime,
      companyVat: '399999999900003',
    };
    expect(isPhase1Applicable(base)).toBe(true);
    expect(isPhase1Applicable({ ...base, countryCode: 'AE' })).toBe(false);
    expect(isPhase1Applicable({ ...base, confirmationDatetime: null })).toBe(false);
    expect(isPhase1Applicable({ ...base, companyVat: '' })).toBe(false);
    expect(isPhase1Applicable({ ...base, companyVat: null })).toBe(false);
  });
});

describe('_l10n_sa_build_qr (zatca_mixin.py:36-59)', () => {
  test('matches the pinned TLV payload', () => {
    expect(buildZatcaPhase1Qr(qrInput)).toBe(GOLDEN_QR);
  });

  test('totals are absolute and timestamped in Riyadh', () => {
    const negative = buildZatcaPhase1Qr({
      ...qrInput,
      totals: { totalAmount: -1150.5, totalTax: -150.075 },
    });
    expect(negative).toBe(GOLDEN_QR);
  });
});

describe('_compute_qr_code_str (zatca_mixin.py:61-66)', () => {
  test('is null where Odoo stores False', () => {
    expect(
      computeQrCodeStr({
        ...qrInput,
        countryCode: 'SA',
        confirmationDatetime: qrInput.confirmationDatetime,
        companyVat: '399999999900003',
      }),
    ).toBe(GOLDEN_QR);
    expect(
      computeQrCodeStr({
        ...qrInput,
        countryCode: 'AE',
        confirmationDatetime: qrInput.confirmationDatetime,
        companyVat: '399999999900003',
      }),
    ).toBeNull();
  });

  test('the mixin default hides the reason', () => {
    expect(defaultShowL10nSaReason()).toBe(false);
  });
});
