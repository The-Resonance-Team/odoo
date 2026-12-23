import { describe, expect, test } from 'bun:test';

import {
  applyReceiptIdentifierFromMetadata,
  selectReceiptIdentifier,
  type PrinterReceiptData,
} from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source:
// l10n_pe_pos/static/src/app/utils/printer/generate_printer_data.js:5-28.
function receipt(): PrinterReceiptData {
  return { partner: { name: 'Luigys Toro' }, extra_data: {} };
}

describe('printer receipt identifier (generate_printer_data.js)', () => {
  test('the VAT is treated as PE_RUC', () => {
    expect(selectReceiptIdentifier({ vat: '20123456789' })).toEqual({
      key: 'PE_RUC',
      value: '20123456789',
    });
  });

  test('metadata sequence orders the identifiers', () => {
    const partner = {
      vat: '20123456789',
      additional_identifiers: { PE_DNI: '70025425' },
      available_additional_identifiers_metadata: {
        PE_RUC: { label: 'RUC', sequence: 10 },
        PE_DNI: { label: 'DNI', sequence: 20 },
      },
    };
    expect(selectReceiptIdentifier(partner)).toEqual({
      key: 'PE_RUC',
      value: '20123456789',
    });

    const data = applyReceiptIdentifierFromMetadata(receipt(), partner, 'PE');
    expect(data.partner).toEqual({ name: 'Luigys Toro', vat: '20123456789' });
    expect(data.extra_data.partner_vat_label).toBe('RUC');
  });

  test('a missing sequence sorts as 100', () => {
    const partner = {
      vat: '20123456789',
      additional_identifiers: { PE_DNI: '70025425' },
      available_additional_identifiers_metadata: {
        PE_DNI: { label: 'DNI', sequence: 20 },
      },
    };
    expect(selectReceiptIdentifier(partner)).toEqual({
      key: 'PE_DNI',
      value: '70025425',
    });
  });

  test('ties keep insertion order and the unshifted VAT comes first', () => {
    expect(selectReceiptIdentifier({ additional_identifiers: { A: 'a', B: 'b' } })).toEqual({
      key: 'A',
      value: 'a',
    });
    expect(selectReceiptIdentifier({ vat: 'v', additional_identifiers: { A: 'a' } })).toEqual({
      key: 'PE_RUC',
      value: 'v',
    });
  });

  test('the winning entry must have a value; there is no fallback to the next', () => {
    const partner = {
      additional_identifiers: { A: '', B: 'b' },
      available_additional_identifiers_metadata: { A: { sequence: 1 }, B: { sequence: 2 } },
    };
    expect(selectReceiptIdentifier(partner)).toBeNull();
    expect(applyReceiptIdentifierFromMetadata(receipt(), partner, 'PE')).toEqual(receipt());
  });

  test('no identifiers means no selection', () => {
    expect(selectReceiptIdentifier({})).toBeNull();
  });

  test('a label is only added when the metadata has one', () => {
    const data = applyReceiptIdentifierFromMetadata(
      receipt(),
      { additional_identifiers: { A: 'a' }, available_additional_identifiers_metadata: { A: {} } },
      'PE',
    );
    expect(data.partner).toEqual({ name: 'Luigys Toro', vat: 'a' });
    expect(data.extra_data.partner_vat_label).toBeUndefined();
  });

  test('the guard keeps the data for another fiscal country or no partner', () => {
    const data = receipt();
    expect(applyReceiptIdentifierFromMetadata(data, { vat: '1' }, 'CL')).toBe(data);
    expect(applyReceiptIdentifierFromMetadata(data, null, 'PE')).toBe(data);
  });
});
