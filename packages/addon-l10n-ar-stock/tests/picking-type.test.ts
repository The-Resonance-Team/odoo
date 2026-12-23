import { describe, expect, test } from 'bun:test';

import {
  allowedDeliveryGuideDocumentTypeIds,
  computeDeliverySequenceFields,
  DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS,
  deliverySequenceCreationValues,
  deliverySequencePrefixValue,
  nextDeliveryNumberValue,
  sequenceNumberError,
  sequenceNumbersError,
} from '@odoo/addon-l10n-ar-stock';

describe('_get_allowed_document_type_ids', () => {
  test('resolves the two Remito types in Odoo order', () => {
    expect(DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS).toEqual(['l10n_ar.dc_r_r', 'l10n_ar.dc_remito_x']);
    const resolved: string[] = [];
    const ids = allowedDeliveryGuideDocumentTypeIds((xmlid) => {
      resolved.push(xmlid);
      return xmlid === 'l10n_ar.dc_r_r' ? 660 : 790;
    });
    expect(ids).toEqual([660, 790]);
    expect(resolved).toEqual(['l10n_ar.dc_r_r', 'l10n_ar.dc_remito_x']);
  });
});

describe('_constrains_l10n_ar_sequence_number', () => {
  test('exactly eight ASCII digits are valid', () => {
    expect(sequenceNumberError('00012345')).toBeNull();
    expect(sequenceNumberError('99999999')).toBeNull();
  });

  test('empty values are skipped', () => {
    expect(sequenceNumberError(false)).toBeNull();
    expect(sequenceNumberError(null)).toBeNull();
    expect(sequenceNumberError(undefined)).toBeNull();
    expect(sequenceNumberError('')).toBeNull();
  });

  test('anything else raises the Odoo ValidationError message', () => {
    const message = (number: string) =>
      `${number} is not a valid sequence number. Sequence numbers should contain exactly 8 digits (e.g. 00012345).`;
    for (const number of ['1234567', '123456789', 'abcdefgh', '0001234 ', ' 0001234', '0001234a']) {
      expect(sequenceNumberError(number)).toBe(message(number));
    }
  });

  test('non-ASCII digits are not digits for the Python regex', () => {
    expect(sequenceNumberError('١٢٣٤٥٦٧٨')).toBe(
      '١٢٣٤٥٦٧٨ is not a valid sequence number. Sequence numbers should contain exactly 8 digits (e.g. 00012345).',
    );
  });

  test('start is checked before end', () => {
    expect(sequenceNumbersError('bad', 'also-bad')).toContain('bad is not a valid');
    expect(sequenceNumbersError('00000001', 'bad')).toContain('bad is not a valid');
    expect(sequenceNumbersError('00000001', '00000999')).toBeNull();
  });
});

describe('_compute_l10n_ar_stock_sequence_fields', () => {
  test('without a sequence both fields are false', () => {
    expect(computeDeliverySequenceFields(false)).toEqual({
      deliverySequencePrefix: false,
      nextDeliveryNumber: false,
    });
    expect(computeDeliverySequenceFields(null)).toEqual({
      deliverySequencePrefix: false,
      nextDeliveryNumber: false,
    });
  });

  test('every trailing dash is stripped from the prefix', () => {
    expect(computeDeliverySequenceFields({ prefix: '00001-', numberNext: 7 })).toEqual({
      deliverySequencePrefix: '00001',
      nextDeliveryNumber: 7,
    });
    expect(
      computeDeliverySequenceFields({ prefix: '00001--', numberNext: 7 }).deliverySequencePrefix,
    ).toBe('00001');
    expect(
      computeDeliverySequenceFields({ prefix: '---', numberNext: 7 }).deliverySequencePrefix,
    ).toBe('');
  });

  test('a false prefix is the empty string and zero is kept', () => {
    expect(computeDeliverySequenceFields({ prefix: false, numberNext: 0 })).toEqual({
      deliverySequencePrefix: '',
      nextDeliveryNumber: 0,
    });
  });
});

describe('the sequence inverse values', () => {
  test('_ensure_l10n_ar_stock_sequence create values', () => {
    expect(
      deliverySequenceCreationValues({
        companyName: 'Argentine Company',
        displayName: 'Remito Outgoing',
        companyId: 3,
      }),
    ).toEqual({
      name: 'Argentine Company Sequence Remito Outgoing',
      company_id: 3,
      padding: 8,
      implementation: 'no_gap',
    });
  });

  test('the prefix write always appends one dash', () => {
    expect(deliverySequencePrefixValue('00001')).toBe('00001-');
    expect(deliverySequencePrefixValue('00001-')).toBe('00001--');
    expect(deliverySequencePrefixValue('')).toBeNull();
    expect(deliverySequencePrefixValue(false)).toBeNull();
  });

  test('the next number write skips zero', () => {
    expect(nextDeliveryNumberValue(5)).toBe(5);
    expect(nextDeliveryNumberValue(0)).toBeNull();
    expect(nextDeliveryNumberValue(false)).toBeNull();
  });
});
