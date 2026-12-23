import { describe, expect, test } from 'bun:test';

import { computeDeliveryGuideFlags } from '@odoo/addon-l10n-ar-stock';

describe('_compute_l10n_ar_delivery_guide_flags', () => {
  test('a done outgoing transfer with a document type and no guide can generate', () => {
    expect(
      computeDeliveryGuideFlags({
        state: 'done',
        documentTypeId: 91,
        deliveryGuideNumber: false,
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({ allowGenerate: true, allowSend: false });
  });

  test('a numbered outgoing transfer can send and cannot generate again', () => {
    expect(
      computeDeliveryGuideFlags({
        state: 'done',
        documentTypeId: 91,
        deliveryGuideNumber: '00001-00000001',
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({ allowGenerate: false, allowSend: true });
  });

  test('send does not need a document type, only a number on an outgoing type', () => {
    expect(
      computeDeliveryGuideFlags({
        state: 'done',
        documentTypeId: false,
        deliveryGuideNumber: '00001-00000001',
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({ allowGenerate: false, allowSend: true });
  });

  test('a numbered incoming transfer cannot send', () => {
    expect(
      computeDeliveryGuideFlags({
        state: 'done',
        documentTypeId: 91,
        deliveryGuideNumber: '00001-00000001',
        pickingTypeCode: 'incoming',
      }),
    ).toEqual({ allowGenerate: false, allowSend: false });
  });

  test('a transfer that is not done cannot generate', () => {
    for (const state of ['draft', 'waiting', 'confirmed', 'assigned', 'cancel']) {
      expect(
        computeDeliveryGuideFlags({
          state,
          documentTypeId: 91,
          deliveryGuideNumber: false,
          pickingTypeCode: 'outgoing',
        }).allowGenerate,
      ).toBe(false);
    }
  });

  test('an empty guide number is false', () => {
    expect(
      computeDeliveryGuideFlags({
        state: 'done',
        documentTypeId: 91,
        deliveryGuideNumber: '',
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({ allowGenerate: true, allowSend: false });
  });
});
