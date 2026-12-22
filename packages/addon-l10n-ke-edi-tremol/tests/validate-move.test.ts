import { describe, expect, test } from 'bun:test';

import {
  KE_VALIDATION_MESSAGES,
  validateKeMove,
  type KeLineForValidation,
  type KeMoveForValidation,
  type KeTaxForValidation,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:69-109. Odoo runs the
// checks on recordsets; the rewrite receives the same field values as plain
// objects.

function baseMove(overrides: Partial<KeMoveForValidation> = {}): KeMoveForValidation {
  return {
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
    ...overrides,
  };
}

function line(
  taxes: readonly KeTaxForValidation[],
  overrides: Partial<KeLineForValidation> = {},
): KeLineForValidation {
  return { name: 'Widget', displayType: 'product', taxes, ...overrides };
}

function tax(amount: number, hasItemCode = false): KeTaxForValidation {
  return { amount, hasItemCode };
}

describe('_l10n_ke_validate_move (account_move.py:69-109)', () => {
  test('a configured Kenyan posted invoice has no errors', () => {
    expect(validateKeMove([baseMove()])).toEqual([]);
  });

  test('non-Kenyan invoice', () => {
    expect(validateKeMove([baseMove({ countryCode: 'UG' })])).toEqual([
      { moveName: 'INV/2023/00001', errors: [KE_VALIDATION_MESSAGES.notKenyan] },
    ]);
  });

  test('company currency is not KES', () => {
    expect(validateKeMove([baseMove({ companyCurrencyIsKes: false })])[0].errors).toEqual([
      KE_VALIDATION_MESSAGES.notKes,
    ]);
  });

  test('move is not posted', () => {
    expect(validateKeMove([baseMove({ state: 'draft' })])[0].errors).toEqual([
      KE_VALIDATION_MESSAGES.notPosted,
    ]);
  });

  test('document is neither an invoice nor a credit note', () => {
    expect(validateKeMove([baseMove({ moveType: 'in_invoice' })])[0].errors).toEqual([
      KE_VALIDATION_MESSAGES.wrongType,
    ]);
  });

  test('document already carries fiscal-device details', () => {
    for (const field of [
      { cuInvoiceNumber: 'CU-1' },
      { cuSerialNumber: 'SER-1' },
      { cuQrCode: 'qr' },
      { cuDatetime: '2024-01-01 10:00:00' },
    ] satisfies Partial<KeMoveForValidation>[]) {
      expect(validateKeMove([baseMove(field)])[0].errors).toEqual([
        KE_VALIDATION_MESSAGES.alreadySent,
      ]);
    }
  });

  test('credit note must reference a submitted invoice', () => {
    expect(
      validateKeMove([baseMove({ moveType: 'out_refund', reversedEntryCuInvoiceNumber: null })])[0]
        .errors,
    ).toEqual([KE_VALIDATION_MESSAGES.creditNoteReference]);
    expect(
      validateKeMove([baseMove({ moveType: 'out_refund', reversedEntryCuInvoiceNumber: 'CU-42' })]),
    ).toEqual([]);
  });

  test('every error of a fully misconfigured move is reported in order', () => {
    const broken = baseMove({
      countryCode: 'UG',
      companyCurrencyIsKes: false,
      state: 'draft',
      moveType: 'in_refund',
      cuQrCode: 'qr',
      lines: [line([])],
    });
    expect(validateKeMove([broken])[0].errors).toEqual([
      KE_VALIDATION_MESSAGES.notKenyan,
      KE_VALIDATION_MESSAGES.notKes,
      KE_VALIDATION_MESSAGES.notPosted,
      KE_VALIDATION_MESSAGES.wrongType,
      KE_VALIDATION_MESSAGES.alreadySent,
      'On line Widget, you must select one and only one VAT tax.',
    ]);
  });

  test('product line needs exactly one VAT tax', () => {
    expect(validateKeMove([baseMove({ lines: [line([])] })])[0].errors).toEqual([
      'On line Widget, you must select one and only one VAT tax.',
    ]);
    expect(validateKeMove([baseMove({ lines: [line([tax(16), tax(8)])] })])[0].errors).toEqual([
      'On line Widget, you must select one and only one VAT tax.',
    ]);
  });

  test('non-VAT taxes do not count towards the VAT tax selection', () => {
    expect(validateKeMove([baseMove({ lines: [line([tax(2), tax(16)])] })])).toEqual([]);
  });

  test('a 0% or exempt VAT tax needs a KRA item code', () => {
    expect(validateKeMove([baseMove({ lines: [line([tax(0, false)])] })])[0].errors).toEqual([
      'On line Widget, a tax with a KRA item code must be selected, since the tax is 0% or exempt.',
    ]);
    expect(validateKeMove([baseMove({ lines: [line([tax(0, true)])] })])).toEqual([]);
  });

  test('the item-code check reads tax_ids[0], like Odoo (account_move.py:103)', () => {
    // First tax has no item code, but it is not the VAT tax: no error.
    expect(validateKeMove([baseMove({ lines: [line([tax(2, false), tax(16, true)])] })])).toEqual(
      [],
    );
    // First tax is the 0% VAT tax without an item code: error.
    expect(
      validateKeMove([baseMove({ lines: [line([tax(0, false), tax(2, true)])] })])[0].errors,
    ).toEqual([
      'On line Widget, a tax with a KRA item code must be selected, since the tax is 0% or exempt.',
    ]);
  });

  test('non-product lines are ignored', () => {
    expect(validateKeMove([baseMove({ lines: [line([], { displayType: 'tax' })] })])).toEqual([]);
  });

  test('only invalid moves are returned, in input order', () => {
    const result = validateKeMove([
      baseMove({ name: 'OK' }),
      baseMove({ name: 'BAD-1', state: 'draft' }),
      baseMove({ name: 'BAD-2', countryCode: 'UG' }),
    ]);
    expect(result.map((entry) => entry.moveName)).toEqual(['BAD-1', 'BAD-2']);
  });
});
