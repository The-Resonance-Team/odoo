import { describe, expect, test } from 'bun:test';
import {
  compareDocumentTypeValue,
  DOCUMENT_TYPE_MAPPING,
  getDocumentType,
  importTypeForDocumentType,
  isSimplifiedDocumentType,
  selectDocumentType,
} from '@odoo/addon-l10n-it-edi';
import type { ItDocumentTypeFeatures } from '@odoo/addon-l10n-it-edi';

const ordinary: ItDocumentTypeFeatures = {
  moveTypes: 'out_invoice',
  partnerInEu: true,
  partnerCountryCode: 'IT',
  simplified: false,
  selfInvoice: false,
  taxTags: new Set(),
  downpayment: false,
  servicesOrGoods: 'consu',
  goodsInItaly: false,
  professionalFees: false,
};

describe('FatturaPA document types', () => {
  test('mapping has every TD code in priority order', () => {
    expect(Object.keys(DOCUMENT_TYPE_MAPPING)).toEqual([
      'TD01',
      'TD02',
      'TD03',
      'TD04',
      'TD05',
      'TD06',
      'TD07',
      'TD08',
      'TD09',
      'TD28',
      'TD16',
      'TD17',
      'TD18',
      'TD19',
    ]);
  });

  test('compare follows list membership, set intersection and equality', () => {
    expect(compareDocumentTypeValue('out_invoice', ['in_invoice', 'out_invoice'])).toBe(true);
    expect(compareDocumentTypeValue('out_refund', ['in_invoice', 'out_invoice'])).toBe(false);
    expect(compareDocumentTypeValue(new Set(['VJ3', 'VJ9']), new Set(['VJ3']))).toBe(true);
    expect(compareDocumentTypeValue(new Set(['VJ9']), new Set(['VJ3']))).toBe(false);
    expect(compareDocumentTypeValue('IT', 'IT')).toBe(true);
    expect(compareDocumentTypeValue(false, true)).toBe(false);
  });

  test('ordinary invoices, credit notes, debit notes and downpayments', () => {
    expect(selectDocumentType(ordinary)).toBe('TD01');
    expect(selectDocumentType({ ...ordinary, moveTypes: 'out_refund' })).toBe('TD04');
    expect(selectDocumentType({ ...ordinary, debitNote: true })).toBe('TD05');
    expect(selectDocumentType({ ...ordinary, downpayment: true })).toBe('TD02');
    expect(selectDocumentType({ ...ordinary, downpayment: true, professionalFees: true })).toBe(
      'TD03',
    );
  });

  test('self invoices select the reverse-charge grid', () => {
    expect(
      selectDocumentType({
        ...ordinary,
        moveTypes: 'in_invoice',
        selfInvoice: true,
        taxTags: new Set(['VJ6']),
      }),
    ).toBe('TD16');
    expect(
      selectDocumentType({
        ...ordinary,
        moveTypes: 'in_invoice',
        selfInvoice: true,
        taxTags: new Set(['VJ3']),
        servicesOrGoods: 'service',
      }),
    ).toBe('TD17');
    expect(
      selectDocumentType({
        ...ordinary,
        moveTypes: 'in_invoice',
        selfInvoice: true,
        taxTags: new Set(['VJ9']),
        goodsInItaly: false,
      }),
    ).toBe('TD18');
    expect(
      selectDocumentType({
        ...ordinary,
        moveTypes: 'in_invoice',
        selfInvoice: true,
        taxTags: new Set(['VJ3']),
        goodsInItaly: true,
      }),
    ).toBe('TD19');
    expect(
      selectDocumentType({
        ...ordinary,
        moveTypes: 'in_invoice',
        selfInvoice: true,
        partnerCountryCode: 'SM',
      }),
    ).toBe('TD28');
  });

  test('a user-selected type switches to its simplified sibling', () => {
    // tests/test_edi_export.py:893-975 (forced simplified document types).
    expect(getDocumentType({ selectedCode: 'TD01', isSimplified: true, features: ordinary })).toBe(
      'TD07',
    );
    expect(getDocumentType({ selectedCode: 'TD04', isSimplified: true, features: ordinary })).toBe(
      'TD08',
    );
    expect(getDocumentType({ selectedCode: 'TD05', isSimplified: true, features: ordinary })).toBe(
      'TD09',
    );
    expect(getDocumentType({ selectedCode: 'TD01', isSimplified: false, features: ordinary })).toBe(
      'TD01',
    );
    expect(getDocumentType({ selectedCode: false, isSimplified: false, features: ordinary })).toBe(
      'TD01',
    );
  });

  test('no document type matches when every candidate is ruled out', () => {
    expect(selectDocumentType({ ...ordinary, moveTypes: 'entry' })).toBe(false);
  });

  test('simplified document types and import types', () => {
    expect(isSimplifiedDocumentType('TD07')).toBe(true);
    expect(isSimplifiedDocumentType('TD08')).toBe(true);
    expect(isSimplifiedDocumentType('TD09')).toBe(true);
    expect(isSimplifiedDocumentType('TD01')).toBe(false);
    expect(isSimplifiedDocumentType(false)).toBe(false);
    expect(importTypeForDocumentType('TD01')).toBe('in_invoice');
    expect(importTypeForDocumentType('TD04')).toBe('in_refund');
    expect(importTypeForDocumentType('TD99')).toBeUndefined();
  });
});
