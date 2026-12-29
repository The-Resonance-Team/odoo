import { describe, expect, test } from 'bun:test';

import {
  computeCountryFlagUrl,
  computeSponsorUrl,
  computeSponsorWebsiteUrl,
  computeWebsiteDescription,
  computeWebsiteImageSource,
  DEFAULT_EXHIBITOR_TYPE,
  DEFAULT_SPONSOR_IMAGE_URL,
  DEFAULT_SPONSOR_RIBBON_STYLE,
  defaultSponsorTypeSequence,
  EXHIBITOR_TYPES,
  isHtmlEmpty,
  pickDefaultSponsorTypeId,
  SPONSOR_RIBBON_STYLES,
  synchronizeWithPartner,
} from '../index';

// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py and
// event_sponsor_type.py (pinned 67611077d3ee).

describe('event.sponsor selections', () => {
  test('exhibitor types and their default (:38-40)', () => {
    expect(EXHIBITOR_TYPES).toEqual({
      sponsor: 'Footer Logo Only',
      exhibitor: 'Exhibitor',
      online: 'Online Exhibitor',
    });
    expect(DEFAULT_EXHIBITOR_TYPE).toBe('sponsor');
  });

  test('ribbon styles and their default (event_sponsor_type.py:17-21)', () => {
    expect(SPONSOR_RIBBON_STYLES).toEqual({
      no_ribbon: 'No Ribbon',
      Gold: 'Gold',
      Silver: 'Silver',
      Bronze: 'Bronze',
    });
    expect(DEFAULT_SPONSOR_RIBBON_STYLE).toBe('no_ribbon');
  });
});

describe('sponsor type defaults (event_sponsor_type.py:12-13, event_sponsor.py:26-27)', () => {
  test('the next sequence is the highest plus one, 1 when empty', () => {
    expect(defaultSponsorTypeSequence(null)).toBe(1);
    expect(defaultSponsorTypeSequence(0)).toBe(1);
    expect(defaultSponsorTypeSequence(5)).toBe(6);
  });

  test('the default type is the highest sequence', () => {
    expect(
      pickDefaultSponsorTypeId([
        { id: 1, sequence: 3 },
        { id: 2, sequence: 1 },
      ]),
    ).toBe(1);
    expect(pickDefaultSponsorTypeId([])).toBeNull();
  });
});

describe('synchronizeWithPartner (:111-116)', () => {
  test('keeps the sponsor value, else takes the partner one', () => {
    expect(synchronizeWithPartner('Sponsor', 'Partner')).toBe('Sponsor');
    expect(synchronizeWithPartner('', 'Partner')).toBe('Partner');
    expect(synchronizeWithPartner(null, 'Partner')).toBe('Partner');
  });
});

describe('computeSponsorUrl (:78-82)', () => {
  test('the partner website wins or fills an empty url', () => {
    expect(computeSponsorUrl('https://partner.example', 'https://sponsor.example')).toBe(
      'https://partner.example',
    );
    expect(computeSponsorUrl(null, 'https://sponsor.example')).toBe('https://sponsor.example');
    expect(computeSponsorUrl(null, null)).toBeNull();
  });
});

describe('computeWebsiteImageSource (:100-109)', () => {
  test('sponsor image, then partner image, then the default', () => {
    expect(computeWebsiteImageSource('img', 'partner')).toBe('sponsor');
    expect(computeWebsiteImageSource(null, 'partner')).toBe('partner');
    expect(computeWebsiteImageSource(null, null)).toBe('default');
    expect(DEFAULT_SPONSOR_IMAGE_URL).toBe(
      '/website_event_exhibitor/static/src/img/event_sponsor_default.svg',
    );
  });
});

describe('computeCountryFlagUrl (:154-160)', () => {
  test('the country image or False', () => {
    expect(computeCountryFlagUrl('/flags/be.png')).toBe('/flags/be.png');
    expect(computeCountryFlagUrl(null)).toBeNull();
  });
});

describe('isHtmlEmpty and computeWebsiteDescription (odoo/tools/mail.py:532-545, :119-123)', () => {
  test('empty content and void formatting tags are empty', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p></p>')).toBe(true);
    expect(isHtmlEmpty('<p><br></p>')).toBe(true);
    expect(isHtmlEmpty('<p style="color: red;"><br></p>')).toBe(true);
  });

  test('text and icon-only content are not empty', () => {
    expect(isHtmlEmpty('<p>hello</p>')).toBe(false);
    expect(isHtmlEmpty('<p><i class="fa fa-star"></i></p>')).toBe(false);
  });

  test('the description falls back to the partner only when empty', () => {
    expect(computeWebsiteDescription('<p><br></p>', '<p>Partner</p>')).toBe('<p>Partner</p>');
    expect(computeWebsiteDescription('<p>Sponsor</p>', '<p>Partner</p>')).toBe('<p>Sponsor</p>');
  });
});

describe('computeSponsorWebsiteUrl (:166-171)', () => {
  test('only a saved sponsor gets a path', () => {
    expect(computeSponsorWebsiteUrl(true, 'test-event', 'acme')).toBe(
      '/event/test-event/exhibitor/acme',
    );
    expect(computeSponsorWebsiteUrl(false, 'test-event', 'acme')).toBeNull();
  });
});
