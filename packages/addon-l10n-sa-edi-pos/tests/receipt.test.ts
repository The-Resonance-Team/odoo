import { describe, expect, test } from 'bun:test';

import {
  companyIdentificationRows,
  notLegalNotice,
  posOrderReceiptPlan,
  printerReceiptConditions,
} from '@odoo/addon-l10n-sa-edi-pos';

describe('posOrderReceiptPlan (pos_order_receipt.py:9-17)', () => {
  test('a Saudi legal document carries code_sa and the QR source', () => {
    expect(
      posOrderReceiptPlan({ companyCountryCode: 'SA', qrCodeStr: 'qr', ediState: 'accepted' }),
    ).toEqual({ codeSa: true, notLegal: false, saQrCode: 'qr' });
  });

  test('a warning state is legal too', () => {
    expect(
      posOrderReceiptPlan({ companyCountryCode: 'SA', qrCodeStr: 'qr', ediState: 'warning' })
        .saQrCode,
    ).toBe('qr');
  });

  test('a missing QR removes the image and flags the document not legal', () => {
    expect(
      posOrderReceiptPlan({ companyCountryCode: 'SA', qrCodeStr: null, ediState: 'accepted' }),
    ).toEqual({ codeSa: true, notLegal: true, saQrCode: null });
  });

  test('a non-accepted state removes the image even with a QR', () => {
    expect(
      posOrderReceiptPlan({ companyCountryCode: 'SA', qrCodeStr: 'qr', ediState: 'rejected' }),
    ).toEqual({ codeSa: true, notLegal: true, saQrCode: null });
  });

  test('another company still computes the legal flags, with code_sa false', () => {
    expect(
      posOrderReceiptPlan({ companyCountryCode: 'AE', qrCodeStr: 'qr', ediState: 'accepted' }),
    ).toEqual({ codeSa: false, notLegal: false, saQrCode: 'qr' });
  });
});

describe('printerReceiptConditions (generate_printer_data.js:7-13)', () => {
  test('code_sa follows invoice-mandatory, not the company country', () => {
    expect(
      printerReceiptConditions({ isInvoiceMandatory: true, qrCodeStr: 'qr', ediState: 'accepted' }),
    ).toEqual({ codeSa: true, notLegal: false });
    expect(
      printerReceiptConditions({
        isInvoiceMandatory: false,
        qrCodeStr: 'qr',
        ediState: 'accepted',
      }),
    ).toEqual({ codeSa: false, notLegal: false });
  });

  test('notLegal follows the QR and EDI state', () => {
    expect(
      printerReceiptConditions({ isInvoiceMandatory: true, qrCodeStr: '', ediState: 'accepted' }),
    ).toEqual({ codeSa: true, notLegal: true });
  });
});

describe('notLegalNotice (pos_order_receipt.xml:4-11)', () => {
  const base = { isSettlement: false, notLegal: true, codeSa: true, dualLanguageReceipt: false };

  test('shows for a Saudi, non-settlement, not-legal receipt', () => {
    expect(notLegalNotice(base)).toEqual({ show: true, showArabic: false });
  });

  test('the Arabic line needs a bilingual receipt', () => {
    expect(notLegalNotice({ ...base, dualLanguageReceipt: true })).toEqual({
      show: true,
      showArabic: true,
    });
  });

  test('a settlement hides the notice', () => {
    expect(notLegalNotice({ ...base, isSettlement: true }).show).toBe(false);
  });

  test('a legal document or another country hides the notice', () => {
    expect(notLegalNotice({ ...base, notLegal: false }).show).toBe(false);
    expect(notLegalNotice({ ...base, codeSa: false }).show).toBe(false);
  });

  test('the Arabic line never shows without the notice', () => {
    expect(
      notLegalNotice({ ...base, isSettlement: true, dualLanguageReceipt: true }).showArabic,
    ).toBe(false);
  });
});

describe('companyIdentificationRows (pos_receipt_common.xml:5-20)', () => {
  test('maps every set company field to a label/value row', () => {
    expect(
      companyIdentificationRows({
        l10n_sa_edi_building_number: '1234',
        l10n_sa_edi_plot_identification: '5678',
        l10n_sa_edi_additional_identification_scheme: 'NAT',
        l10n_sa_edi_additional_identification_number: '9876',
      }),
    ).toEqual([
      { label: 'Building:', value: '1234' },
      { label: 'Plot:', value: '5678' },
      { label: 'NAT:', value: '9876' },
    ]);
  });

  test('an additional number without a scheme has an empty label', () => {
    expect(
      companyIdentificationRows({
        l10n_sa_edi_additional_identification_number: '9876',
      }),
    ).toEqual([{ label: '', value: '9876' }]);
  });

  test('unset fields are omitted', () => {
    expect(companyIdentificationRows({ l10n_sa_edi_building_number: '1234' })).toEqual([
      { label: 'Building:', value: '1234' },
    ]);
    expect(companyIdentificationRows({})).toEqual([]);
  });
});
