import { describe, expect, test } from 'bun:test';

import { computePublisherWarrantyMessage } from '@odoo/addon-website-mail';

// Odoo 20 source: odoo-old/addons/website_mail/models/update.py:10-14.
// website_mail ships no tests; the expected values are transcribed from the
// source (msg['website'] = True; return msg).

describe('computePublisherWarrantyMessage (update.py:10-14)', () => {
  test('adds website: true to the base message', () => {
    expect(computePublisherWarrantyMessage({ db_uuid: 'uuid', n_users: 3 })).toEqual({
      db_uuid: 'uuid',
      n_users: 3,
      website: true,
    });
  });

  test('overwrites an existing website key with true', () => {
    expect(computePublisherWarrantyMessage({ website: false, other: 1 })).toEqual({
      website: true,
      other: 1,
    });
  });

  test('does not mutate the input message', () => {
    const message = { db_uuid: 'uuid' };
    const result = computePublisherWarrantyMessage(message);
    expect(message).toEqual({ db_uuid: 'uuid' });
    expect(result).not.toBe(message);
  });
});
