import { describe, expect, test } from 'bun:test';

import {
  categorizeDeliveryGuideSend,
  deliveryGuideSendErrorMessage,
  deliveryGuideSendErrors,
  processingDeliveryGuidesAction,
} from '@odoo/addon-l10n-ar-stock';

import { picking } from './fixtures';

describe('_l10n_ar_validate_send_delivery_guide classification', () => {
  test('the first failing condition wins, in Odoo elif order', () => {
    const noType = picking({
      name: 'WH/OUT/00001',
      deliveryGuideNumber: false,
      partnerEmail: false,
      cronUserId: 7,
      pickingType: { documentTypeId: false },
    });
    const noNumber = picking({
      name: 'WH/OUT/00002',
      deliveryGuideNumber: false,
      partnerEmail: false,
      cronUserId: 7,
    });
    const noEmail = picking({
      name: 'WH/OUT/00003',
      deliveryGuideNumber: '00001-00000003',
      partnerEmail: false,
      cronUserId: 7,
    });
    const queued = picking({
      name: 'WH/OUT/00004',
      deliveryGuideNumber: '00001-00000004',
      cronUserId: 7,
    });
    const categories = categorizeDeliveryGuideSend([noType, noNumber, noEmail, queued]);
    expect(categories.noDocType).toEqual([noType]);
    expect(categories.noNumber).toEqual([noNumber]);
    expect(categories.noEmail).toEqual([noEmail]);
    expect(categories.alreadyQueued).toEqual([queued]);
  });

  test('allErrors concatenates the three categories and leaves out queued', () => {
    const noEmail = picking({
      name: 'A',
      deliveryGuideNumber: '00001-00000001',
      partnerEmail: false,
    });
    const noNumber = picking({ name: 'B', deliveryGuideNumber: false });
    const noType = picking({ name: 'C', pickingType: { documentTypeId: false } });
    const queued = picking({ name: 'D', deliveryGuideNumber: '00001-00000004', cronUserId: 3 });
    const categories = categorizeDeliveryGuideSend([noEmail, noNumber, noType, queued]);
    expect(categories.allErrors).toEqual([noType, noNumber, noEmail]);
    expect(categories.allErrors).not.toContain(queued);
  });

  test('an empty set has no errors', () => {
    const categories = categorizeDeliveryGuideSend([]);
    expect(categories.allErrors).toEqual([]);
    expect(deliveryGuideSendErrors(categories)).toEqual([]);
    expect(deliveryGuideSendErrorMessage([])).toBeNull();
  });
});

describe('_l10n_ar_validate_send_delivery_guide errors', () => {
  test('all four bullets in Odoo order', () => {
    const categories = categorizeDeliveryGuideSend([
      picking({ name: 'WH/OUT/00001', pickingType: { documentTypeId: false } }),
      picking({ name: 'WH/OUT/00002', deliveryGuideNumber: false }),
      picking({ name: 'WH/OUT/00003', deliveryGuideNumber: '00001-00000003', partnerEmail: false }),
      picking({ name: 'WH/OUT/00004', deliveryGuideNumber: '00001-00000004', cronUserId: 2 }),
    ]);
    expect(deliveryGuideSendErrors(categories)).toEqual([
      "- The operation types on the deliveries are not configured for delivery guides: ['WH/OUT/00001'].",
      "- No delivery guide has been generated yet for the following deliveries: ['WH/OUT/00002'].",
      "- The contacts on the following deliveries have no email address: ['WH/OUT/00003'].",
      "- The following deliveries are already queued for sending: ['WH/OUT/00004'].",
    ]);
  });

  test('the full UserError message joins the bullets with newlines', () => {
    expect(deliveryGuideSendErrorMessage(['- one', '- two'])).toBe(
      'Cannot send delivery guides for the following transfers:\n- one\n- two',
    );
  });
});

describe('the queued send action', () => {
  test('is Odoo display_notification payload', () => {
    expect(processingDeliveryGuidesAction()).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'info',
        title: 'Processing Delivery Guides',
        message: 'Delivery guides are being sent in the background.',
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});
