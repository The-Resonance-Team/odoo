import { describe, expect, test } from 'bun:test';

import {
  KE_OSCU_ACTIVE_MESSAGE,
  KeCuPostError,
  keCuPostAction,
  pythonJsonDumpsStrings,
  type KeCuPostMove,
  type KeMoveForValidation,
  type KePartnerAddress,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:262-291.

const partner: KePartnerAddress = {
  name: 'Sirius Cybernetics Corporation',
  vat: 'A000123456F',
  countryCode: 'KE',
  street: 'Test Street',
  street2: 'Further Test Street',
  zip: '00500',
  city: 'Nairobi',
};

const validation: KeMoveForValidation = {
  name: 'INV/2023/00001',
  countryCode: 'KE',
  companyCurrencyIsKes: true,
  state: 'posted',
  moveType: 'out_invoice',
  cuInvoiceNumber: null,
  cuSerialNumber: null,
  cuQrCode: null,
  cuDatetime: null,
  reversedEntryCuInvoiceNumber: null,
  lines: [],
};

function move(overrides: Partial<KeCuPostMove> = {}): KeCuPostMove {
  return {
    id: 42,
    proxyAddress: 'http://localhost:8069',
    companyVat: 'P051234567X',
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
    validation,
    ...overrides,
  };
}

describe('l10n_ke_action_cu_post (account_move.py:262-291)', () => {
  test('builds the client action descriptor', () => {
    const action = keCuPostAction({ oscuActive: false, moves: [move()] });
    expect(action.type).toBe('ir.actions.client');
    expect(action.tag).toBe('l10n_ke_post_send');
    expect(action.params).toHaveLength(1);
    const param = action.params[0];
    expect(param.moveId).toBe(42);
    expect(param.proxyAddress).toBe('http://localhost:8069');
    expect(param.companyVat).toBe('P051234567X');
    expect(param.name).toBe('INV202300001');
    const expected = [
      '01;     0;0;1;Sirius Cybernetics Corporation;A000123456F   ;' +
        'Test StreetFurther Test Street;Test StreetFurther Test Street;' +
        '00500Nairobi                  ;                              ;' +
        'INV202300001   ',
      '1Infinite Improbability Drive        ;A;1234.56;Uni;0039.11.53;Spacecraft including;0.0*10.0,-25.0%',
      '8',
      'h',
    ];
    expect(param.messages).toBe(
      `[${expected.map((message) => JSON.stringify(message)).join(', ')}]`,
    );
  });

  test('refuses when the company is on OSCU', () => {
    try {
      keCuPostAction({ oscuActive: true, moves: [move()] });
      throw new Error('expected a KeCuPostError');
    } catch (error) {
      expect(error).toBeInstanceOf(KeCuPostError);
      const postError = error as KeCuPostError;
      expect(postError.kind).toBe('oscu-active');
      expect(postError.message).toBe(KE_OSCU_ACTIVE_MESSAGE);
    }
  });

  test('refuses with the concatenated validation errors', () => {
    const invalid = move({ validation: { ...validation, state: 'draft' } });
    try {
      keCuPostAction({ oscuActive: false, moves: [invalid] });
      throw new Error('expected a KeCuPostError');
    } catch (error) {
      expect(error).toBeInstanceOf(KeCuPostError);
      const postError = error as KeCuPostError;
      expect(postError.kind).toBe('invalid-configuration');
      expect(postError.message).toBe(
        'Invalid invoice configuration on INV/2023/00001:\n' +
          'This invoice/credit note has not been posted. Please confirm it to continue.\n\n',
      );
      expect(postError.validationErrors).toHaveLength(1);
    }
  });
});

describe('json.dumps of the message list', () => {
  test('default separators and ensure_ascii escaping', () => {
    expect(pythonJsonDumpsStrings([])).toBe('[]');
    expect(pythonJsonDumpsStrings(['a', 'b'])).toBe('["a", "b"]');
    expect(pythonJsonDumpsStrings(['é'])).toBe('["\\u00e9"]');
    expect(pythonJsonDumpsStrings(['a"b'])).toBe('["a\\"b"]');
  });
});
