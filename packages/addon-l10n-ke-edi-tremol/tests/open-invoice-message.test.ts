import { describe, expect, test } from 'bun:test';

import {
  decodeCp1251,
  serializeOpenInvoice,
  type KeOpenInvoiceInput,
  type KePartnerAddress,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:128-155 and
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

function input(overrides: Partial<KeOpenInvoiceInput> = {}): KeOpenInvoiceInput {
  return {
    moveType: 'out_invoice',
    name: 'INV202300001',
    commercialPartner: partner,
    partner,
    reversedEntryCuInvoiceNumber: null,
    ...overrides,
  };
}

describe('_l10n_ke_cu_open_invoice_message (account_move.py:128-155)', () => {
  test('simple invoice header (test_move_export.py)', () => {
    expect(decodeCp1251(serializeOpenInvoice(input()))).toBe(
      '01;     0;0;1;Sirius Cybernetics Corporation;A000123456F   ;' +
        'Test StreetFurther Test Street;Test StreetFurther Test Street;' +
        '00500Nairobi                  ;                              ;' +
        'INV202300001   ',
    );
  });

  test('credit note uses A and appends the related CU invoice number', () => {
    expect(
      decodeCp1251(
        serializeOpenInvoice(
          input({
            moveType: 'out_refund',
            name: 'RINV202300001',
            reversedEntryCuInvoiceNumber: '42424200420000004242',
          }),
        ),
      ),
    ).toBe(
      '01;     0;0;A;Sirius Cybernetics Corporation;A000123456F   ;' +
        'Test StreetFurther Test Street;Test StreetFurther Test Street;' +
        '00500Nairobi                  ;                              ;' +
        '4242420042000000424;RINV202300001  ',
    );
  });

  test('sends no customer VAT when the commercial partner is not Kenyan', () => {
    const message = decodeCp1251(
      serializeOpenInvoice(input({ commercialPartner: { ...partner, countryCode: 'UG' } })),
    );
    expect(message.split(';')[5]).toBe('              ');
  });
});
