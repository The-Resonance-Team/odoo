import { describe, expect, test } from 'bun:test';

import {
  ACCOUNT_NOTIFICATION_CHANNEL,
  cronFailureChatterPosts,
  DELIVERY_GUIDE_CRON_FAILURE_MESSAGES,
  deliveryGuideSendFailedNotification,
  deliveryGuidesSentNotification,
} from '@odoo/addon-l10n-ar-stock';

import { picking } from './fixtures';

describe('bus notification payloads', () => {
  test('the channel is account_notification', () => {
    expect(ACCOUNT_NOTIFICATION_CHANNEL).toBe('account_notification');
  });

  test('the failed-send warning lists the names and opens the failed pickings', () => {
    expect(deliveryGuideSendFailedNotification(['WH/OUT/00001', 'WH/OUT/00002'], [11, 12])).toEqual(
      {
        type: 'warning',
        title: 'Delivery Guide Send Failed',
        message:
          'The following Delivery Guides could not be sent due to validation errors:\nWH/OUT/00001\nWH/OUT/00002',
        action_button: {
          name: 'Open',
          action_name: 'Failed Delivery Guides',
          model: 'stock.picking',
          res_ids: [11, 12],
        },
      },
    );
  });

  test('the sent notification opens the processed pickings', () => {
    expect(deliveryGuidesSentNotification([21])).toEqual({
      type: 'success',
      title: 'Delivery Guides Sent',
      message: 'The following Delivery Guide emails have been sent successfully.',
      action_button: {
        name: 'Open',
        action_name: 'Sent Delivery Guides',
        model: 'stock.picking',
        res_ids: [21],
      },
    });
  });
});

describe('_l10n_ar_handle_cron_failures chatter', () => {
  test('the three messages are the Odoo source strings', () => {
    expect(DELIVERY_GUIDE_CRON_FAILURE_MESSAGES).toEqual({
      noDocType:
        'Delivery guide could not be sent: the operation type is not configured for delivery guides.',
      noNumber: 'Delivery guide could not be sent: no delivery guide number has been generated.',
      noEmail: 'Delivery guide could not be sent: the contact has no email address.',
    });
  });

  test('posts follow category then recordset order', () => {
    const noTypeOne = picking({ name: 'WH/OUT/00001', pickingType: { documentTypeId: false } });
    const noTypeTwo = picking({ name: 'WH/OUT/00002', pickingType: { documentTypeId: false } });
    const noNumber = picking({ name: 'WH/OUT/00003', deliveryGuideNumber: false });
    const noEmail = picking({ name: 'WH/OUT/00004', partnerEmail: false });
    expect(
      cronFailureChatterPosts({
        noDocType: [noTypeOne, noTypeTwo],
        noNumber: [noNumber],
        noEmail: [noEmail],
      }),
    ).toEqual([
      { picking: noTypeOne, message: DELIVERY_GUIDE_CRON_FAILURE_MESSAGES.noDocType },
      { picking: noTypeTwo, message: DELIVERY_GUIDE_CRON_FAILURE_MESSAGES.noDocType },
      { picking: noNumber, message: DELIVERY_GUIDE_CRON_FAILURE_MESSAGES.noNumber },
      { picking: noEmail, message: DELIVERY_GUIDE_CRON_FAILURE_MESSAGES.noEmail },
    ]);
  });
});
