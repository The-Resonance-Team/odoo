import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PARTNER_IMAGE_HEIGHT,
  PARTNER_IMAGE_FORMATS,
  partnerContactDetails,
  partnerImageHeight,
  SETTINGS_VIEWS,
} from '../index';

// Expected values are transcribed from the website builder option templates
// and views/website_partnership_templates.xml.

describe('SETTINGS_VIEWS', () => {
  test('the view xmlids toggled by the builder options', () => {
    expect(SETTINGS_VIEWS).toEqual({
      contactDetails: 'website_partnership.contact_details',
      partnerAddress: 'website_partnership.o_wcrm_partner_address',
      search: 'website_partnership.search_setting',
      companiesOnly: 'website_partnership.companies_only_setting',
      categories: 'website_partnership.categories_setting',
      linkedPartnerPage: 'website_partnership.linked_partner_page_setting',
      imageOneOne: 'website_partnership.image_one_one_partner_page',
      imageSixFive: 'website_partnership.image_six_five_partner_page',
      imageFourFive: 'website_partnership.image_four_five_partner_page',
    });
  });
});

describe('partner image formats', () => {
  test('the three select options and their card heights', () => {
    expect(PARTNER_IMAGE_FORMATS['1:1']).toEqual({
      label: '1:1',
      height: 300,
      view: 'website_partnership.image_one_one_partner_page',
    });
    expect(PARTNER_IMAGE_FORMATS['6:5']).toEqual({
      label: '6:5',
      height: 250,
      view: 'website_partnership.image_six_five_partner_page',
    });
    expect(PARTNER_IMAGE_FORMATS['4:5']).toEqual({
      label: '4:5',
      height: 375,
      view: 'website_partnership.image_four_five_partner_page',
    });
  });

  test('the base card height is 208 and each format overrides it (templates:89)', () => {
    expect(DEFAULT_PARTNER_IMAGE_HEIGHT).toBe(208);
    expect(partnerImageHeight()).toBe(208);
    expect(partnerImageHeight(null)).toBe(208);
    expect(partnerImageHeight('1:1')).toBe(300);
    expect(partnerImageHeight('6:5')).toBe(250);
    expect(partnerImageHeight('4:5')).toBe(375);
  });
});

describe('partnerContactDetails', () => {
  test('contact details need a customer page and the setting (templates:142,157-161)', () => {
    expect(partnerContactDetails(true, true)).toBe(true);
    expect(partnerContactDetails(true, false)).toBe(false);
    expect(partnerContactDetails(false, true)).toBe(false);
    expect(partnerContactDetails(false, false)).toBe(false);
  });
});
