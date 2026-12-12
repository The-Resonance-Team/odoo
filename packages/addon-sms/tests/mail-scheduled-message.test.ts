import { describe, expect, test } from 'bun:test';

import { planScheduledMessageEditForm, planScheduledMessagePost } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_scheduled_message.py
// _post_message_send:18-28 and open_edit_form:30-48. test_sms_composer.py
// test_sms_composer_schedule_action covers the SMS send path.

describe('planScheduledMessagePost (mail_scheduled_message.py:18-28)', () => {
  test('an SMS note sends the plaintext body with the note subtype (test_sms_composer_schedule_action)', () => {
    expect(
      planScheduledMessagePost({
        sendMethod: 'sms',
        bodyPlain: 'See our promo here:\nhttps://odoo.com\nEnjoy!',
        isNote: true,
        noteSubtypeId: 4n,
      }),
    ).toEqual({
      kind: 'sms',
      body: 'See our promo here:\nhttps://odoo.com\nEnjoy!',
      subtypeId: 4n,
    });
  });

  test('an SMS that is not a note has no subtype', () => {
    expect(
      planScheduledMessagePost({
        sendMethod: 'sms',
        bodyPlain: 'Hello',
        isNote: false,
        noteSubtypeId: 4n,
      }),
    ).toEqual({ kind: 'sms', body: 'Hello', subtypeId: null });
  });

  test('the email send method keeps the base behavior', () => {
    expect(
      planScheduledMessagePost({
        sendMethod: 'email',
        bodyPlain: 'Hello',
        isNote: true,
        noteSubtypeId: 4n,
      }),
    ).toEqual({ kind: 'default' });
  });
});

describe('planScheduledMessageEditForm (mail_scheduled_message.py:30-48)', () => {
  test('an SMS scheduled message opens the SMS composer prefilled', () => {
    expect(planScheduledMessageEditForm({ sendMethod: 'sms', id: 7n, bodyPlain: 'Hello' })).toEqual(
      {
        name: 'Edit Scheduled SMS',
        type: 'ir.actions.act_window',
        res_model: 'sms.composer',
        view_mode: 'form',
        views: [[false, 'form']],
        target: 'new',
        context: {
          default_mail_scheduled_message_id: 7n,
          default_body: 'Hello',
          dialog_size: 'medium',
        },
      },
    );
  });

  test('the email send method keeps the base action', () => {
    expect(
      planScheduledMessageEditForm({ sendMethod: 'email', id: 7n, bodyPlain: 'Hello' }),
    ).toBeNull();
  });
});
