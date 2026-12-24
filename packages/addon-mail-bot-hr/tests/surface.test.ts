import { describe, expect, test } from 'bun:test';

import * as mailBotHr from '../index';

// Odoo 20 source: odoo-old/addons/mail_bot_hr at commit 67611077d3ee has only
// __init__.py (empty), __manifest__.py, i18n/ and views/res_users_views.xml.
// It defines no model, method, field or compute; the manifest
// (`depends: ['mail_bot', 'hr']`, `auto_install: True`) only bridges the two
// addons, and the views relocate the `notification_alert` widget between the
// hr user-preference forms. This test pins the empty surface so no unported
// behavior can hide behind it.

describe('addon-mail-bot-hr port surface', () => {
  test('the entry point exports nothing', () => {
    expect(Object.keys(mailBotHr)).toEqual([]);
  });
});
