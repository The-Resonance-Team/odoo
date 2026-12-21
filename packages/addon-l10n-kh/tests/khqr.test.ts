import { describe, expect, test } from 'bun:test';

import {
  buildKhEmvQrPayload,
  KHQR_EXPIRY_MS,
  khAdditionalDataField,
  khMerchantAccountInfo,
  khMerchantCategoryCode,
  khQrCodeValsList,
  khTimestampField,
  type KhPartnerBank,
} from '@odoo/addon-l10n-kh';

// Ported from odoo-old/addons/l10n_kh/models/res_bank.py at Odoo 20 commit
// 67611077d3ee. Odoo exercises these through the ORM; the rewrite calls the
// pure functions with the same field values.
const KHR = { name: 'KHR', rounding: 1 };
const USD = { name: 'USD', rounding: 0.01 };
const NOW = 1700000000000;

function khBank(overrides: Partial<KhPartnerBank> = {}): KhPartnerBank {
  return {
    countryCode: 'KH',
    proxyType: 'bakong_id_solo',
    proxyValue: 'sokha@acleda',
    includeReference: true,
    partner: { name: 'KH Company', city: 'Phnom Penh' },
    ...overrides,
  };
}

/** Top-level TLV fields of an EMVCo payload, for structural assertions. */
function tlv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload.slice(offset, offset + 2);
    const length = Number(payload.slice(offset + 2, offset + 4));
    fields.set(tag, payload.slice(offset + 4, offset + 4 + length));
    offset += 4 + length;
  }
  return fields;
}

describe('KHQR payload (res_bank.py:32-43, 60-81)', () => {
  test('the timestamp field carries the creation time and a one-month expiry', () => {
    expect(KHQR_EXPIRY_MS).toBe(2_592_000_000);
    expect(khTimestampField(NOW)).toBe('0013170000000000001131702592000000');
    expect(khTimestampField(NOW)).toBe(
      `00${'1700000000000'.length}170000000000001${'1702592000000'.length}1702592000000`,
    );
  });

  test('the solo merchant identifier is tag 29 with sub-tag 0', () => {
    expect(khMerchantAccountInfo(khBank())).toEqual([29, '0012sokha@acleda']);
  });

  test('the corporate identifier is tag 30 with identifier, merchant id and bank name', () => {
    expect(
      khMerchantAccountInfo(
        khBank({
          proxyType: 'bakong_id_merchant',
          proxyValue: 'shop@acleda',
          merchantId: 'M123',
          bankName: 'ACLEDA',
        }),
      ),
    ).toEqual([30, '0011shop@acleda0104M1230206ACLEDA']);
  });

  test('any other case keeps the base (None, None) tuple', () => {
    expect(khMerchantAccountInfo(khBank({ proxyType: 'none' }))).toEqual([null, null]);
    expect(khMerchantAccountInfo(khBank({ countryCode: 'US' }))).toEqual([null, null]);
  });

  test('the additional data field and category code are KH-only overrides', () => {
    expect(khAdditionalDataField('KH', 'INV/1')).toBe('0105INV/1');
    expect(khAdditionalDataField('US', 'INV/1')).toBeNull();
    expect(khMerchantCategoryCode('KH')).toBe('0001');
    expect(khMerchantCategoryCode('US')).toBe('0000');
  });

  test('the KH field list ends with tag 99 and sets the KH category code', () => {
    const vals = khQrCodeValsList({
      bank: khBank(),
      amount: 100,
      currency: KHR,
      freeCommunication: 'INV/2026/0001',
      nowMs: NOW,
    });
    expect(vals).toEqual([
      [0, '01'],
      [1, '12'],
      [29, '0012sokha@acleda'],
      [52, '0001'],
      [53, '116'],
      [54, 100],
      [58, 'KH'],
      [59, 'KH Company'],
      [60, 'Phnom Penh'],
      [62, '0113INV/2026/0001'],
      [99, '0013170000000000001131702592000000'],
    ]);
    expect(vals.at(-1)?.[0]).toBe(99);
  });

  test('a non-KH account gets no tag 99 and no KH overrides', () => {
    const vals = khQrCodeValsList({
      bank: khBank({ countryCode: 'US', includeReference: false }),
      amount: 100,
      currency: USD,
      freeCommunication: 'INV/1',
      nowMs: NOW,
    });
    const tags = new Map(vals.map(([tag, value]) => [String(tag), value]));
    expect(tags.has('99')).toBe(false);
    expect(tags.get('52')).toBe('0000');
    expect(tags.get('53')).toBe('840');
    // The base list keeps the (62, None) tuple; serialization omits it.
    expect(tags.get('62')).toBeNull();
  });

  test('a zero amount at the currency rounding is omitted', () => {
    const vals = khQrCodeValsList({ bank: khBank(), amount: 0, currency: KHR, nowMs: NOW });
    expect(vals.find(([tag]) => tag === 54)?.[1]).toBeNull();
    const payload = buildKhEmvQrPayload({
      bank: khBank(),
      amount: 0,
      currency: KHR,
      nowMs: NOW,
    });
    expect(tlv(payload).has('54')).toBe(false);
  });

  test('include_reference false omits the additional data field', () => {
    const vals = khQrCodeValsList({
      bank: khBank({ includeReference: false }),
      amount: 100,
      currency: KHR,
      freeCommunication: 'INV/1',
      nowMs: NOW,
    });
    expect(vals.find(([tag]) => tag === 62)?.[1]).toBeNull();
  });

  test('the solo payload is the exact EMVCo TLV string with its CRC', () => {
    expect(
      buildKhEmvQrPayload({
        bank: khBank(),
        amount: 100,
        currency: KHR,
        freeCommunication: 'INV/2026/0001',
        nowMs: NOW,
      }),
    ).toBe(
      '00020101021229160012sokha@acleda52040001530311654031005802KH5910KH Company6010Phnom Penh62170113INV/2026/0001993400131700000000000011317025920000006304BAAE',
    );
  });

  test('the corporate USD payload is the exact EMVCo TLV string with its CRC', () => {
    const payload = buildKhEmvQrPayload({
      bank: khBank({
        proxyType: 'bakong_id_merchant',
        proxyValue: 'shop@acleda',
        merchantId: 'M123',
        bankName: 'ACLEDA',
        includeReference: false,
      }),
      amount: 12.5,
      currency: USD,
      structuredCommunication: 'STRUCT-1',
      nowMs: NOW,
    });
    expect(payload).toBe(
      '00020101021230330011shop@acleda0104M1230206ACLEDA520400015303840540412.55802KH5910KH Company6010Phnom Penh9934001317000000000000113170259200000063040AD7',
    );
    expect(tlv(payload).get('54')).toBe('12.5');
  });

  test('a non-KH payload has no timestamp field', () => {
    const payload = buildKhEmvQrPayload({
      bank: khBank({ countryCode: 'US', includeReference: false }),
      amount: 100,
      currency: USD,
      nowMs: NOW,
    });
    expect(tlv(payload).has('99')).toBe(false);
  });
});
