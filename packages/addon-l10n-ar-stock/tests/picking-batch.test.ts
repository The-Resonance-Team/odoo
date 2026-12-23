import { describe, expect, test } from 'bun:test';

import {
  computeDeliveryGuideButtons,
  selectBatchPickingsToGenerate,
  selectBatchPickingsToSend,
} from '@odoo/addon-l10n-ar-stock';

describe('_compute_l10n_ar_delivery_guide_buttons', () => {
  test('a done batch with a document type and an eligible picking shows generate', () => {
    expect(
      computeDeliveryGuideButtons({
        state: 'done',
        documentTypeId: 91,
        pickings: [{ allowGenerate: true, allowSend: false }],
      }),
    ).toEqual({ showGenerate: true, showSend: false });
  });

  test('the send button shows when any picking allows sending', () => {
    expect(
      computeDeliveryGuideButtons({
        state: 'done',
        documentTypeId: 91,
        pickings: [
          { allowGenerate: false, allowSend: true },
          { allowGenerate: false, allowSend: false },
        ],
      }),
    ).toEqual({ showGenerate: false, showSend: true });
  });

  test('a batch that is not done hides both buttons', () => {
    for (const state of ['draft', 'in_progress', 'cancel']) {
      expect(
        computeDeliveryGuideButtons({
          state,
          documentTypeId: 91,
          pickings: [{ allowGenerate: true, allowSend: true }],
        }),
      ).toEqual({ showGenerate: false, showSend: false });
    }
  });

  test('no document type or no picking hides both buttons', () => {
    expect(
      computeDeliveryGuideButtons({
        state: 'done',
        documentTypeId: false,
        pickings: [{ allowGenerate: true }],
      }),
    ).toEqual({ showGenerate: false, showSend: false });
    expect(
      computeDeliveryGuideButtons({ state: 'done', documentTypeId: 91, pickings: [] }),
    ).toEqual({
      showGenerate: false,
      showSend: false,
    });
  });
});

describe('batch delegation filters', () => {
  test('only pickings with the generate flag are selected', () => {
    const first = { name: 'A', allowGenerate: true };
    const second = { name: 'B', allowGenerate: false };
    expect(selectBatchPickingsToGenerate([first, second])).toEqual([first]);
  });

  test('only pickings with the send flag are selected', () => {
    const first = { name: 'A', allowSend: false };
    const second = { name: 'B', allowSend: true };
    expect(selectBatchPickingsToSend([first, second])).toEqual([second]);
  });
});
