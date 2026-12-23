import { describe, expect, test } from 'bun:test';

import {
  buildCaiData,
  categorizeDeliveryGuideCreation,
  checkCaiSequenceRange,
  deliveryGuideCreationErrorMessage,
  deliveryGuideCreationErrors,
} from '@odoo/addon-l10n-ar-stock';

import { picking } from './fixtures';

describe('l10n_ar_action_create_delivery_guide classification', () => {
  test('a guide number wins over the state and the document type', () => {
    const done = picking({ name: 'WH/OUT/00001', deliveryGuideNumber: '00001-00000001' });
    const draft = picking({
      name: 'WH/OUT/00002',
      state: 'draft',
      deliveryGuideNumber: '00001-00000002',
    });
    const categories = categorizeDeliveryGuideCreation([done, draft]);
    expect(categories.alreadyGenerated).toEqual([done, draft]);
    expect(categories.notDone).toEqual([]);
    expect(categories.noDocType).toEqual([]);
  });

  test('the state wins over the document type', () => {
    const confirmed = picking({
      name: 'WH/OUT/00001',
      state: 'confirmed',
      pickingType: { documentTypeId: 91 },
    });
    const categories = categorizeDeliveryGuideCreation([confirmed]);
    expect(categories.notDone).toEqual([confirmed]);
    expect(categories.noDocType).toEqual([]);
  });

  test('a done transfer without a document type is an error', () => {
    const noType = picking({ name: 'WH/OUT/00001', pickingType: { documentTypeId: false } });
    const categories = categorizeDeliveryGuideCreation([noType]);
    expect(categories.noDocType).toEqual([noType]);
  });

  test('an eligible transfer is in no category and input order is kept', () => {
    const first = picking({ name: 'WH/OUT/00001' });
    const second = picking({ name: 'WH/OUT/00002', state: 'assigned' });
    const third = picking({ name: 'WH/OUT/00003', pickingType: { documentTypeId: null } });
    const categories = categorizeDeliveryGuideCreation([first, second, third]);
    expect(categories.alreadyGenerated).toEqual([]);
    expect(categories.notDone).toEqual([second]);
    expect(categories.noDocType).toEqual([third]);
  });
});

describe('l10n_ar_action_create_delivery_guide errors', () => {
  test('no errors when every picking is eligible', () => {
    const categories = categorizeDeliveryGuideCreation([picking()]);
    expect(deliveryGuideCreationErrors(categories)).toEqual([]);
    expect(deliveryGuideCreationErrorMessage([])).toBeNull();
  });

  test('the messages interpolate the mapped names like a Python list', () => {
    const categories = categorizeDeliveryGuideCreation([
      picking({ name: 'WH/OUT/00001', deliveryGuideNumber: '00001-00000001' }),
      picking({ name: 'WH/OUT/00002', state: 'draft' }),
      picking({ name: 'WH/OUT/00003', pickingType: { documentTypeId: false } }),
    ]);
    expect(deliveryGuideCreationErrors(categories)).toEqual([
      "- ['WH/OUT/00001'] already have a delivery guide.",
      "- ['WH/OUT/00002'] must be validated before generating a delivery guide.",
      "- The operation types on the deliveries are not configured for delivery guides: ['WH/OUT/00003'].",
    ]);
  });

  test('several names are one quoted, comma-separated list', () => {
    const categories = categorizeDeliveryGuideCreation([
      picking({ name: 'WH/OUT/00001', state: 'draft' }),
      picking({ name: 'WH/OUT/00002', state: 'assigned' }),
    ]);
    expect(deliveryGuideCreationErrors(categories)).toEqual([
      "- ['WH/OUT/00001', 'WH/OUT/00002'] must be validated before generating a delivery guide.",
    ]);
  });

  test('the full UserError message joins the bullets with newlines', () => {
    const errors = ['- one', '- two'];
    expect(deliveryGuideCreationErrorMessage(errors)).toBe(
      'Cannot generate delivery guides for the following transfers:\n- one\n- two',
    );
  });
});

describe('CAI sequence range', () => {
  const base = {
    sequenceStart: '00000001',
    sequenceEnd: '00000999',
    caiAuthorizationCode: '1234567890',
    deliveryGuideNumber: '00001-00000001',
  };

  test('the bounds are inclusive', () => {
    expect(checkCaiSequenceRange({ ...base, nextSequenceNumber: 1 })).toBeNull();
    expect(checkCaiSequenceRange({ ...base, nextSequenceNumber: 999 })).toBeNull();
  });

  test('above the end or below the start raises Odoo message', () => {
    expect(
      checkCaiSequenceRange({
        ...base,
        nextSequenceNumber: 1000,
        deliveryGuideNumber: '00001-00001000',
      }),
    ).toBe(
      'The delivery guide number 00001-00001000 exceeds the range specified in the CAI. Please update the range or use a different CAI with a different range.',
    );
    expect(checkCaiSequenceRange({ ...base, nextSequenceNumber: 0 })).toBe(
      'The delivery guide number 00001-00000001 exceeds the range specified in the CAI. Please update the range or use a different CAI with a different range.',
    );
  });

  test('the check only runs with start, end and authorization code', () => {
    expect(
      checkCaiSequenceRange({ ...base, caiAuthorizationCode: false, nextSequenceNumber: 1000 }),
    ).toBeNull();
    expect(
      checkCaiSequenceRange({ ...base, sequenceEnd: false, nextSequenceNumber: 1000 }),
    ).toBeNull();
    expect(
      checkCaiSequenceRange({ ...base, sequenceStart: false, nextSequenceNumber: 1000 }),
    ).toBeNull();
  });
});

describe('the CAI data payload', () => {
  test('every configured value is stored', () => {
    expect(
      buildCaiData({
        documentTypeId: 91,
        caiAuthorizationCode: '1234567890',
        caiExpirationDate: '2025-12-31',
        sequenceStart: '00000001',
        sequenceEnd: '00000999',
      }),
    ).toEqual({
      document_type_id: 91,
      cai_authorization_code: '1234567890',
      cai_expiration_date: '2025-12-31',
      sequence_number_start: '00000001',
      sequence_number_end: '00000999',
    });
  });

  test('unset values are false, like the JSON field', () => {
    expect(buildCaiData({ documentTypeId: 94 })).toEqual({
      document_type_id: 94,
      cai_authorization_code: false,
      cai_expiration_date: false,
      sequence_number_start: false,
      sequence_number_end: false,
    });
  });

  test('empty strings are false', () => {
    const data = buildCaiData({
      documentTypeId: 91,
      caiAuthorizationCode: '',
      caiExpirationDate: '',
      sequenceStart: '',
      sequenceEnd: '',
    });
    expect(data.cai_authorization_code).toBe(false);
    expect(data.cai_expiration_date).toBe(false);
    expect(data.sequence_number_start).toBe(false);
    expect(data.sequence_number_end).toBe(false);
  });
});
