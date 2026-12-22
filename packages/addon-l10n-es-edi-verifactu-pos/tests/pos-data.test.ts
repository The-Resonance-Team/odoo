import { describe, expect, test } from 'bun:test';

import {
  posConfigData,
  posDataFields,
  posEdiMode,
  waitForPushOrder,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

describe('POS data loading', () => {
  test('the company field is appended to the loaded fields', () => {
    // l10n_es_edi_verifactu_pos/models/res_company.py:7-9
    expect(posDataFields(['name', 'currency_id'])).toEqual([
      'name',
      'currency_id',
      'l10n_es_edi_verifactu_required',
    ]);
    expect(posDataFields(['l10n_es_edi_verifactu_required'])).toEqual([
      'l10n_es_edi_verifactu_required',
      'l10n_es_edi_verifactu_required',
    ]);
  });

  test('the refund reasons are added to the first config record only when required', () => {
    // l10n_es_edi_verifactu_pos/models/pos_config.py:12-22
    const reasons = [
      { value: 'R5' as const, name: 'R5: Corrective invoice for simplified invoices' },
    ];
    const data: Array<Record<string, unknown>> = [{ id: 1 }, { id: 2 }];
    expect(posConfigData({ data, verifactuRequired: false, refundReasons: reasons })).toBe(data);
    expect(posConfigData({ data: [], verifactuRequired: true, refundReasons: reasons })).toEqual(
      [],
    );

    const loaded = posConfigData({ data, verifactuRequired: true, refundReasons: reasons });
    expect(loaded).toEqual([{ id: 1, _verifactu_invoice_types: reasons }, { id: 2 }]);
    expect(data).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('the POS EDI mode is Veri*Factu when required', () => {
    // l10n_es_edi_verifactu_pos/models/res_company.py:11-13
    expect(posEdiMode({ verifactuRequired: true, fallbackMode: 'tbai' })).toBe('verifactu');
    expect(posEdiMode({ verifactuRequired: false, fallbackMode: 'tbai' })).toBe('tbai');
    expect(posEdiMode({ verifactuRequired: false, fallbackMode: null })).toBeNull();
  });

  test('push order waits for the server under Veri*Factu', () => {
    // l10n_es_edi_verifactu_pos/static/src/app/models/order.js:4-10
    expect(waitForPushOrder({ verifactuRequired: true, superValue: false })).toBe(true);
    expect(waitForPushOrder({ verifactuRequired: false, superValue: false })).toBe(false);
    expect(waitForPushOrder({ verifactuRequired: false, superValue: true })).toBe(true);
  });
});
