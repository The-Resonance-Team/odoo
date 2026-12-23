import { describe, expect, test } from 'bun:test';

import { applyReceiptIdentifier, type PosReceiptData } from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source: l10n_pe_pos/receipt/pos_order_receipt.py:8-16.
// The values come from tests/test_pe_pos.py:25-44: a PE partner with
// additional_identifiers {'PE_DNI': '70025425'} gets the preferred identifier
// {'value': '70025425', 'label': 'DNI'} from the base helper, which is not
// ported (docs/diff/base-partner.md).
const PE_CONTEXT = { fiscalCountryCode: 'PE', hasPartner: true } as const;

function receiptData(): PosReceiptData {
  return { partner: { name: 'Luigys Toro', vat: false }, extra_data: {} };
}

describe('POS receipt identifier (pos_order_receipt.py)', () => {
  test('the Odoo test values land on the receipt', () => {
    const data = applyReceiptIdentifier(receiptData(), PE_CONTEXT, {
      value: '70025425',
      label: 'DNI',
    });
    expect(data.partner.vat).toBe('70025425');
    expect(data.extra_data.partner_vat_label).toBe('DNI');
  });

  test('the input receipt is not mutated', () => {
    const data = receiptData();
    applyReceiptIdentifier(data, PE_CONTEXT, { value: '70025425', label: 'DNI' });
    expect(data).toEqual({ partner: { name: 'Luigys Toro', vat: false }, extra_data: {} });
  });

  test('a non-PE fiscal country or a missing partner skips the override', () => {
    const data = receiptData();
    expect(
      applyReceiptIdentifier(
        data,
        { fiscalCountryCode: 'CL', hasPartner: true },
        {
          value: '70025425',
          label: 'DNI',
        },
      ),
    ).toBe(data);
    expect(
      applyReceiptIdentifier(
        data,
        { fiscalCountryCode: 'PE', hasPartner: false },
        {
          value: '70025425',
          label: 'DNI',
        },
      ),
    ).toBe(data);
  });

  test('an empty value changes nothing', () => {
    const data = receiptData();
    expect(applyReceiptIdentifier(data, PE_CONTEXT, { value: '', label: 'DNI' })).toBe(data);
    expect(applyReceiptIdentifier(data, PE_CONTEXT, { value: null, label: 'DNI' })).toBe(data);
    expect(applyReceiptIdentifier(data, PE_CONTEXT, {})).toBe(data);
    expect(applyReceiptIdentifier(data, PE_CONTEXT, undefined)).toBe(data);
  });

  test('the label is optional and only added when truthy', () => {
    const withoutLabel = applyReceiptIdentifier(receiptData(), PE_CONTEXT, { value: '123' });
    expect(withoutLabel.partner.vat).toBe('123');
    expect(withoutLabel.extra_data.partner_vat_label).toBeUndefined();

    const emptyLabel = applyReceiptIdentifier(receiptData(), PE_CONTEXT, {
      value: '123',
      label: '',
    });
    expect(emptyLabel.extra_data.partner_vat_label).toBeUndefined();
  });
});
