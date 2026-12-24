import { describe, expect, test } from 'bun:test';

import {
  buildRequestMailValues,
  buildRequestNotificationContext,
  buildRequestSentNotification,
  requestEmailFrom,
  requestMailSubject,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
//   action_send_request :29-68 (encapsulate context :42-47, mail values :49-55,
//   notification :60-68).

test('requestMailSubject quotes the module description', () => {
  expect(requestMailSubject('CRM')).toBe('Module Activation Request for "CRM"');
});

test('buildRequestNotificationContext sets the layout model description', () => {
  expect(buildRequestNotificationContext('CRM')).toEqual({
    model_description: 'Module Activation Request for "CRM"',
  });
});

describe('requestEmailFrom', () => {
  test('prefers the wizard user over the current user', () => {
    expect(requestEmailFrom('Wizard <w@example.com>', 'Admin <a@example.com>')).toBe(
      'Wizard <w@example.com>',
    );
  });

  test('falls back to the current user and then to null', () => {
    expect(requestEmailFrom(null, 'Admin <a@example.com>')).toBe('Admin <a@example.com>');
    expect(requestEmailFrom('', 'Admin <a@example.com>')).toBe('Admin <a@example.com>');
    expect(requestEmailFrom(null, null)).toBeNull();
  });
});

test('buildRequestMailValues builds the mail.mail values', () => {
  expect(
    buildRequestMailValues({
      mailBodyHtml: '<div>body</div>',
      moduleShortdesc: 'CRM',
      partnerId: 9,
      userEmailFormatted: null,
      currentUserEmailFormatted: 'Admin <a@example.com>',
    }),
  ).toEqual({
    auto_delete: true,
    body_html: '<div>body</div>',
    email_from: 'Admin <a@example.com>',
    recipient_ids: [[4, 9]],
    subject: 'Module Activation Request for "CRM"',
  });
});

test('buildRequestSentNotification returns the success notification', () => {
  expect(buildRequestSentNotification()).toEqual({
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      message: 'Request sent',
      next: { type: 'ir.actions.act_window_close' },
    },
  });
});
