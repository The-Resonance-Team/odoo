import { describe, expect, test } from 'bun:test';

import { computeSlideChannelData, countCertificationSlides } from '../index';

// Odoo 20 sources:
//   odoo-old/addons/website_slides_survey/models/survey_survey.py:22-26
//   odoo-old/addons/website_slides_survey/models/slide_slide.py:56
//   odoo-old/addons/website_slides_survey/models/slide_channel.py:20
// The statistics come from odoo-old/addons/website_slides/models:
//   slide_slide.py:302-319 and slide_channel.py:333-352.

describe('computeSlideChannelData (_compute_slide_channel_data, survey_survey.py:22-26)', () => {
  test('the channel ids are deduplicated in first occurrence order', () => {
    expect(
      computeSlideChannelData([
        { channelId: 2n },
        { channelId: 1n },
        { channelId: 2n },
        { channelId: null },
      ]),
    ).toEqual({ channelIds: [2n, 1n], count: 2 });
  });

  test('no slide means no channel', () => {
    expect(computeSlideChannelData([])).toEqual({ channelIds: [], count: 0 });
  });
});

describe('countCertificationSlides (nbr_certification)', () => {
  test('counts published, non-category certification slides', () => {
    expect(
      countCertificationSlides([
        { slideCategory: 'certification', isPublished: true, isCategory: false },
        { slideCategory: 'certification', isPublished: true, isCategory: false },
        { slideCategory: 'quiz', isPublished: true, isCategory: false },
      ]),
    ).toBe(2);
  });

  test('unpublished, category and inactive rows do not count', () => {
    expect(
      countCertificationSlides([
        { slideCategory: 'certification', isPublished: false, isCategory: false },
        { slideCategory: 'certification', isPublished: true, isCategory: true },
        { slideCategory: 'certification', isPublished: true, isCategory: false, active: false },
        { slideCategory: 'certification', isPublished: true, isCategory: false, active: true },
      ]),
    ).toBe(1);
  });

  test('an empty set counts zero', () => {
    expect(countCertificationSlides([])).toBe(0);
  });
});
