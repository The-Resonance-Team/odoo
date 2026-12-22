import { describe, expect, it } from 'bun:test';

import { receiptDataWithTbaiQr } from '../index';

describe('receiptDataWithTbaiQr', () => {
  it('adds the TicketBAI QR to the image payload for a Spanish company', () => {
    const data = {
      image: { logo: 'logo.png' } as Record<string, unknown>,
      lines: [{ name: 'Desk' }],
    };
    expect(
      receiptDataWithTbaiQr({ data, countryCode: 'ES', qrSrc: 'data:image/png;base64,AAA' }),
    ).toEqual({
      image: { logo: 'logo.png', l10n_es_pos_tbai_qrsrc: 'data:image/png;base64,AAA' },
      lines: [{ name: 'Desk' }],
    });
  });

  it('keeps the key even for an empty QR source, like the Odoo template test', () => {
    // test_order_receipt adds 'l10n_es_pos_tbai_qrsrc' to the keys it skips:
    // the key is always present for Spain, only its value varies.
    const result = receiptDataWithTbaiQr({ data: { image: {} }, countryCode: 'ES', qrSrc: '' });
    expect(result.image).toEqual({ l10n_es_pos_tbai_qrsrc: '' });
  });

  it('returns non-Spanish and case-mismatched data unchanged', () => {
    for (const countryCode of ['FR', 'es', 'ES ', null]) {
      const data = { image: { logo: 'logo.png' } };
      expect(receiptDataWithTbaiQr({ data, countryCode, qrSrc: 'qr' })).toBe(data);
    }
  });

  it('does not mutate the input image', () => {
    const data = { image: { logo: 'logo.png' } };
    receiptDataWithTbaiQr({ data, countryCode: 'ES', qrSrc: 'qr' });
    expect(data.image).toEqual({ logo: 'logo.png' });
  });
});
