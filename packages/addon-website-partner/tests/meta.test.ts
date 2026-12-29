import { describe, expect, test } from 'bun:test';

import { delegateWebsiteMetaI18nValue } from '../index';

// Odoo 20 source: odoo-old/addons/website_partner/models/res_users.py:9-11.
// No addon test covers it; expected values are transcribed from the source.

describe('res.users.get_website_meta_i18n_value (res_users.py:9-11)', () => {
  test('a user reads its partner value', () => {
    expect(
      delegateWebsiteMetaI18nValue({
        model: 'res.users',
        fieldName: 'website_meta_description',
        langCode: 'fr_FR',
      }),
    ).toEqual({
      model: 'res.partner',
      fieldName: 'website_meta_description',
      langCode: 'fr_FR',
    });
  });

  test('any other model keeps its own lookup', () => {
    expect(
      delegateWebsiteMetaI18nValue({
        model: 'res.partner',
        fieldName: 'website_meta_keywords',
        langCode: 'en_US',
      }),
    ).toEqual({
      model: 'res.partner',
      fieldName: 'website_meta_keywords',
      langCode: 'en_US',
    });
  });

  test('the request is not mutated', () => {
    const request = { model: 'res.users', fieldName: 'website_meta_description', langCode: 'nl' };
    delegateWebsiteMetaI18nValue(request);
    expect(request.model).toBe('res.users');
  });
});
