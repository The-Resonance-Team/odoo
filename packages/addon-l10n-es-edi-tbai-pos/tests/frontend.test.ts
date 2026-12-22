import { describe, expect, it } from 'bun:test';

import {
  fetchQrAfterValidation,
  printQrFetchNeeded,
  printerDataWithTbaiQr,
  refundReasonPopupDefault,
  refundReasonPopupPayload,
  refundReasonWrite,
  validationQrSrc,
  waitForPushOrder,
} from '../index';

describe('waitForPushOrder', () => {
  it('always waits for a TicketBAI company', () => {
    expect(waitForPushOrder(true, false)).toBe(true);
    expect(waitForPushOrder(true, undefined)).toBe(true);
  });

  it('keeps the super decision otherwise', () => {
    expect(waitForPushOrder(false, false)).toBe(false);
    expect(waitForPushOrder(false, 'super')).toBe('super');
  });
});

describe('validation QR', () => {
  it('fetches only for a TicketBAI company', () => {
    expect(fetchQrAfterValidation(true)).toBe(true);
    expect(fetchQrAfterValidation(false)).toBe(false);
  });

  it('assigns the fetched URL only for a TicketBAI company', () => {
    expect(validationQrSrc({ isTbaiEnabled: true, qrUrl: 'https://tbai/qr' })).toBe(
      'https://tbai/qr',
    );
    expect(validationQrSrc({ isTbaiEnabled: false, qrUrl: 'https://tbai/qr' })).toBeNull();
  });
});

describe('refundReasonWrite', () => {
  const base = {
    isTbaiEnabled: true,
    orderHasAccountMove: true,
    popupPayload: { l10n_es_invoice_type: 'R2' as string | false | null },
  };

  it('sets the reason and forces invoicing after the popup', () => {
    expect(refundReasonWrite(base)).toEqual({
      l10n_es_invoice_type: 'R2',
      to_invoice: true,
    });
  });

  it('writes the popup value as-is, including an unset reason', () => {
    expect(refundReasonWrite({ ...base, popupPayload: { l10n_es_invoice_type: false } })).toEqual({
      l10n_es_invoice_type: false,
      to_invoice: true,
    });
  });

  it('does nothing without the popup, outside TicketBAI or without an invoice', () => {
    expect(refundReasonWrite({ ...base, popupPayload: null })).toBeNull();
    expect(refundReasonWrite({ ...base, isTbaiEnabled: false })).toBeNull();
    expect(refundReasonWrite({ ...base, orderHasAccountMove: false })).toBeNull();
  });
});

describe('printQrFetchNeeded', () => {
  const base = { isTbaiEnabled: true, orderIdIsNumber: true, hasQrSrc: false };

  it('fetches for a saved order without a cached QR', () => {
    expect(printQrFetchNeeded(base)).toBe(true);
  });

  it('does not fetch for an unsaved order, a cached QR or another company', () => {
    expect(printQrFetchNeeded({ ...base, orderIdIsNumber: false })).toBe(false);
    expect(printQrFetchNeeded({ ...base, hasQrSrc: true })).toBe(false);
    expect(printQrFetchNeeded({ ...base, isTbaiEnabled: false })).toBe(false);
  });
});

describe('printerDataWithTbaiQr', () => {
  it('adds the rendered QR to the receipt image', () => {
    const data = { image: { logo: 'logo.png' } as Record<string, unknown>, lines: [] };
    expect(printerDataWithTbaiQr(data, 'https://tbai/qr', 'data:image/png;base64,AAA')).toEqual({
      image: { logo: 'logo.png', l10n_es_pos_tbai_qrsrc: 'data:image/png;base64,AAA' },
      lines: [],
    });
  });

  it('leaves the data unchanged without a URL', () => {
    for (const qrUrl of ['', null, undefined]) {
      const data = { image: { logo: 'logo.png' } };
      expect(printerDataWithTbaiQr(data, qrUrl, 'qr')).toBe(data);
    }
  });

  it('does not mutate the input image', () => {
    const data = { image: { logo: 'logo.png' } };
    printerDataWithTbaiQr(data, 'https://tbai/qr', 'qr');
    expect(data.image).toEqual({ logo: 'logo.png' });
  });
});

describe('refund reason popup', () => {
  it('defaults to R1', () => {
    expect(refundReasonPopupDefault(null)).toBe('R1');
    expect(refundReasonPopupDefault(false)).toBe('R1');
    expect(refundReasonPopupDefault(undefined)).toBe('R1');
    expect(refundReasonPopupDefault('')).toBe('R1');
  });

  it('keeps the order current reason', () => {
    expect(refundReasonPopupDefault('R3')).toBe('R3');
  });

  it('returns the state as the confirmed payload', () => {
    expect(refundReasonPopupPayload({ l10n_es_invoice_type: 'R4' })).toEqual({
      l10n_es_invoice_type: 'R4',
    });
  });
});
