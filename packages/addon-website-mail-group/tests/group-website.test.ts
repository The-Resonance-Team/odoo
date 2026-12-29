import { describe, expect, test } from 'bun:test';

import {
  GROUP_PAGE_PREFIX,
  groupPageUrl,
  planGoToWebsiteAction,
} from '@odoo/addon-website-mail-group';

// Odoo 20 source: odoo-old/addons/website_mail_group/models/mail_group.py:11-17.
// website_mail_group has no Python unit test for this action; the expected
// values are transcribed from the source.

describe('groupPageUrl (action_go_to_website, mail_group.py:16)', () => {
  test('builds the public group page URL from the ir.http slug', () => {
    expect(groupPageUrl('my-group-3')).toBe('/groups/my-group-3');
    expect(groupPageUrl('1')).toBe('/groups/1');
  });

  test('uses the /groups prefix', () => {
    expect(GROUP_PAGE_PREFIX).toBe('/groups');
    expect(groupPageUrl('news-2')).toBe(`${GROUP_PAGE_PREFIX}/news-2`);
  });
});

describe('planGoToWebsiteAction (action_go_to_website, mail_group.py:12-17)', () => {
  test('returns a same-window act_url to the group page', () => {
    expect(planGoToWebsiteAction('my-group-3')).toEqual({
      type: 'ir.actions.act_url',
      target: 'self',
      url: '/groups/my-group-3',
    });
  });
});
