import { describe, expect, test } from 'bun:test';

import {
  decodeCp1251,
  KE_CLOSE_RECEIPT,
  KE_READ_DATETIME,
  serializeCuMessages,
  type KeCuMessagesInput,
  type KePartnerAddress,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:244-256 and
// tests/test_move_export.py::test_export_simple_invoice.

const partner: KePartnerAddress = {
  name: 'Sirius Cybernetics Corporation',
  vat: 'A000123456F',
  countryCode: 'KE',
  street: 'Test Street',
  street2: 'Further Test Street',
  zip: '00500',
  city: 'Nairobi',
};

const input: KeCuMessagesInput = {
  moveType: 'out_invoice',
  name: 'INV202300001',
  commercialPartner: partner,
  partner,
  reversedEntryCuInvoiceNumber: null,
  currencyRate: 1,
  lines: [
    {
      id: 1,
      displayType: 'product',
      quantity: 10,
      priceTotal: 9259.2,
      priceSubtotal: 9259.2,
      priceUnit: 1234.56,
      discount: 25,
      label: 'Infinite Improbability Drive',
      uomName: 'Units',
      flattenedTaxIds: [7],
      itemCode: { code: '0039.11.53', description: 'Spacecraft including', taxRate: 'E' },
      taxDetails: [{ amount: 0, baseAmountCurrency: 9259.2, taxAmountCurrency: 0 }],
      currencyDecimalPlaces: 2,
    },
  ],
};

describe('_l10n_ke_get_cu_messages (account_move.py:244-256)', () => {
  test('open, sale line, close receipt and read datetime', () => {
    expect(serializeCuMessages(input).map((message) => decodeCp1251(message))).toEqual([
      '01;     0;0;1;Sirius Cybernetics Corporation;A000123456F   ;' +
        'Test StreetFurther Test Street;Test StreetFurther Test Street;' +
        '00500Nairobi                  ;                              ;' +
        'INV202300001   ',
      '1Infinite Improbability Drive        ;A;1234.56;Uni;0039.11.53;Spacecraft including;0.0*10.0,-25.0%',
      '8',
      'h',
    ]);
  });

  test('command bytes', () => {
    expect(KE_CLOSE_RECEIPT).toBe(0x38);
    expect(KE_READ_DATETIME).toBe(0x68);
  });
});
