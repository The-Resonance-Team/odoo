import { describe, expect, test } from 'bun:test';

import {
  computeMailingSnippetInfo,
  getSocialMediaLinks,
  invalidSocialLinkKeys,
  SOCIAL_MEDIA_FIELDS,
} from '../index';

describe('res.company social links (res_company.py:13-53)', () => {
  const company = {
    social_facebook: 'https://fb',
    social_linkedin: false,
    social_twitter: 'https://x',
    logo: { name: 'logo' },
    website: 'https://site',
    email: 'a@x.com',
    contactAddress: '1 street',
    displayAddress: '1 street, City',
  } as const;

  test('the eight social fields in source order', () => {
    expect(SOCIAL_MEDIA_FIELDS).toHaveLength(8);
    expect(getSocialMediaLinks(company).social_facebook).toBe('https://fb');
    expect(getSocialMediaLinks(company).social_linkedin).toBe(false);
    expect(getSocialMediaLinks(company).social_discord).toBe(false);
  });

  test('only known social fields are writable', () => {
    expect(invalidSocialLinkKeys(['social_facebook', 'website'])).toEqual(['website']);
    expect(invalidSocialLinkKeys(SOCIAL_MEDIA_FIELDS)).toEqual([]);
  });

  test('snippet info carries the logo flag and addresses', () => {
    expect(computeMailingSnippetInfo(company)).toMatchObject({
      has_logo: true,
      website: 'https://site',
      email: 'a@x.com',
      contact_address: '1 street',
      display_address: '1 street, City',
    });
  });
});
