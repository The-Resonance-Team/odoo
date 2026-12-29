import { describe, expect, test } from 'bun:test';

import {
  SOCIAL_MEDIA_FIELDS,
  SOCIAL_MEDIA_PLATFORMS,
  PLATFORM_TO_FIELD,
  FIELD_TO_PLATFORM,
  isSocialMediaField,
  isSocialMediaPlatform,
  platformToField,
  fieldToPlatform,
  getSocialMediaLinks,
  getSocialLinks,
  get_social_media_links,
  validateSocialLinkKeys,
  planSocialLinkUpdate,
  updateSocialLinks,
  getMailingSnippetInfo,
  addHttpsIfNeeded,
  getAssociatedSocialMedia,
  extractSocialMediaName,
  SOCIAL_MEDIA_INFO,
  toPrismaSocialSidecar,
  fromPrismaSocialSidecar,
  ODOO_TO_PRISMA,
} from '../index';

describe('fields', () => {
  test('has 8 social media fields and platforms', () => {
    expect(SOCIAL_MEDIA_FIELDS.length).toBe(8);
    expect(SOCIAL_MEDIA_PLATFORMS.length).toBe(8);
  });
  test('platform/field roundtrip', () => {
    for (const p of SOCIAL_MEDIA_PLATFORMS) {
      const f = platformToField(p);
      expect(fieldToPlatform(f)).toBe(p);
      expect(PLATFORM_TO_FIELD[p]).toBe(f);
      expect(FIELD_TO_PLATFORM[f]).toBe(p);
    }
  });
  test('isSocialMediaField / isSocialMediaPlatform', () => {
    expect(isSocialMediaField('social_twitter')).toBe(true);
    expect(isSocialMediaField('foo')).toBe(false);
    expect(isSocialMediaPlatform('discord')).toBe(true);
    expect(isSocialMediaPlatform('nope')).toBe(false);
  });
});

describe('social links', () => {
  const company = {
    social_twitter: 'https://x.com/a',
    social_facebook: null,
    logo: 'img',
    website: 'https://example.com',
    email: 'a@b.com',
  };
  test('getSocialMediaLinks returns all fields', () => {
    const links = getSocialMediaLinks(company);
    expect(links.social_twitter).toBe('https://x.com/a');
    expect(Object.keys(links).length).toBe(8);
  });
  test('aliases match', () => {
    expect(getSocialLinks(company)).toEqual(getSocialMediaLinks(company));
    expect(get_social_media_links(company)).toEqual(getSocialMediaLinks(company));
  });
  test('validateSocialLinkKeys throws on invalid', () => {
    expect(() => validateSocialLinkKeys(['social_twitter'])).not.toThrow();
    expect(() => validateSocialLinkKeys(['bad'])).toThrow();
  });
  test('planSocialLinkUpdate validates and copies', () => {
    const out = planSocialLinkUpdate(company, { social_twitter: 'https://x.com/b' });
    expect(out.social_twitter).toBe('https://x.com/b');
  });
  test('updateSocialLinks alias', () => {
    expect(updateSocialLinks(company, { social_discord: 'https://d' }).social_discord).toBe(
      'https://d',
    );
  });
  test('getMailingSnippetInfo', () => {
    const info = getMailingSnippetInfo(
      company,
      { contact_address: 'addr', display_address: 'disp' },
      true,
    );
    expect(info.has_logo).toBe(true);
    expect(info.website).toBe('https://example.com');
    expect(info.email).toBe('a@b.com');
    expect(info.contact_address).toBe('addr');
    expect(info.display_address).toBe('disp');
    expect(info.social_links.social_twitter).toBe('https://x.com/a');
  });
});

describe('url helpers', () => {
  test('addHttpsIfNeeded', () => {
    expect(addHttpsIfNeeded('example.com')).toBe('https://example.com');
    expect(addHttpsIfNeeded('https://x.com')).toBe('https://x.com');
    expect(addHttpsIfNeeded('/path')).toBe('/path');
    expect(addHttpsIfNeeded('')).toBe('');
  });
  test('getAssociatedSocialMedia', () => {
    expect(getAssociatedSocialMedia('https://www.facebook.com/x').name).toBe('facebook');
    expect(getAssociatedSocialMedia('https://youtu.be/abc').name).toBe('youtube');
    expect(getAssociatedSocialMedia('not a url')).toEqual({});
  });
  test('extractSocialMediaName', () => {
    expect(extractSocialMediaName(['foo', 's_social_media_twitter'])).toBe('twitter');
    expect(extractSocialMediaName('s_social_media_discord')).toBe('discord');
  });
  test('SOCIAL_MEDIA_INFO has recorded flags', () => {
    expect(SOCIAL_MEDIA_INFO.facebook.recorded).toBe(true);
    expect(SOCIAL_MEDIA_INFO.paypal.recorded).toBeUndefined();
  });
});

describe('sidecar mapping', () => {
  test('toPrismaSocialSidecar maps fields', () => {
    const out = toPrismaSocialSidecar({ social_twitter: 'https://x.com' });
    expect(out.socialTwitter).toBe('https://x.com');
    expect(Object.keys(out)).toEqual(['socialTwitter']);
  });
  test('roundtrip', () => {
    const values = { social_twitter: 'https://x.com', social_discord: 'https://d' };
    const row = toPrismaSocialSidecar(values);
    const back = fromPrismaSocialSidecar(row);
    expect(back.social_twitter).toBe('https://x.com');
    expect(back.social_discord).toBe('https://d');
  });
  test('ODOO_TO_PRISMA has 8 entries', () => {
    expect(Object.keys(ODOO_TO_PRISMA).length).toBe(8);
  });
});
