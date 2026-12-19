import { describe, expect, test } from 'bun:test';

import { applyContactsActivityIcon, CONTACTS_APP_ICON } from '../index';

// Odoo 20 source: odoo-old/addons/contacts/models/res_users.py
// _get_activity_groups :9-18. The icon value falls back to
// contacts/static/description/icon.png (odoo/modules/module.py:225-226,
// 431-443). The addon has no Odoo unit test for this override; expected
// values are transcribed from the source branches.

interface Group {
  readonly id: number;
  readonly model: string;
  readonly icon: string;
  readonly total_count: number;
}

const baseIcon = '/base/static/description/icon.png';

const partnerGroup: Group = {
  id: 1,
  model: 'res.partner',
  icon: baseIcon,
  total_count: 3,
};

const mailGroup: Group = {
  id: 2,
  model: 'mail.activity',
  icon: '/mail/static/description/icon.png',
  total_count: 1,
};

describe('applyContactsActivityIcon', () => {
  test('the contacts icon replaces the icon of res.partner groups', () => {
    const [group] = applyContactsActivityIcon([partnerGroup]);
    expect(group?.icon).toBe(CONTACTS_APP_ICON);
  });

  test('the contacts icon is the manifest fallback path', () => {
    expect(CONTACTS_APP_ICON).toBe('contacts/static/description/icon.png');
  });

  test('other models keep their icon and their identity', () => {
    const [group] = applyContactsActivityIcon([mailGroup]);
    expect(group).toBe(mailGroup);
    expect(group?.icon).toBe('/mail/static/description/icon.png');
  });

  test('every res.partner group is updated, in order', () => {
    const secondPartner: Group = { ...partnerGroup, id: 3 };
    const groups = applyContactsActivityIcon([partnerGroup, mailGroup, secondPartner]);
    expect(groups.map((group) => group.id)).toEqual([1, 2, 3]);
    expect(groups.map((group) => group.icon)).toEqual([
      CONTACTS_APP_ICON,
      '/mail/static/description/icon.png',
      CONTACTS_APP_ICON,
    ]);
  });

  test('the other group fields are preserved', () => {
    const [group] = applyContactsActivityIcon([partnerGroup]);
    expect(group).toEqual({ ...partnerGroup, icon: CONTACTS_APP_ICON });
  });

  test('the input groups are not mutated', () => {
    const groups = [partnerGroup];
    applyContactsActivityIcon(groups);
    expect(partnerGroup.icon).toBe(baseIcon);
    expect(groups).toEqual([partnerGroup]);
  });

  test('an empty list stays empty', () => {
    expect(applyContactsActivityIcon([])).toEqual([]);
  });
});
