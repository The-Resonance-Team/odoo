import { describe, expect, test } from 'bun:test';

import {
  checkChannelEnroll,
  checkChannelPartnerCompletion,
  checkSlideContentExclusion,
  checkSlidePartnerVote,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:208-211,
// slide_slide.py:174-177, slide_slide_partner.py:24-27,
// slide_channel_partner.py:41-44. PostgreSQL accepts TRUE or NULL.

describe('checkChannelEnroll (slide_channel.py:208-211)', () => {
  test('a members-only channel needs the invite policy', () => {
    expect(checkChannelEnroll({ visibility: 'members', enroll: 'public' })).toEqual({
      constraint: 'slide.channel._check_enroll',
      message:
        "The Enroll Policy should be set to 'On Invitation' when visibility is set to 'Course Attendees'",
    });
    expect(checkChannelEnroll({ visibility: 'members', enroll: 'invite' })).toBeNull();
  });

  test('other visibilities are free and NULL passes', () => {
    expect(checkChannelEnroll({ visibility: 'public', enroll: 'public' })).toBeNull();
    expect(checkChannelEnroll({ visibility: 'members', enroll: null })).toBeNull();
    expect(checkChannelEnroll({ visibility: null, enroll: null })).toBeNull();
  });
});

describe('checkSlideContentExclusion (slide_slide.py:174-177)', () => {
  test('a slide cannot have both a URL and HTML content', () => {
    expect(checkSlideContentExclusion({ htmlContent: '<p>x</p>', url: 'https://x' })).toEqual({
      constraint: 'slide.slide._exclusion_html_content_and_url',
      message: 'A slide is either filled with a url or HTML content. Not both.',
    });
  });

  test('one of them, or none, passes', () => {
    expect(checkSlideContentExclusion({ htmlContent: '<p>x</p>', url: null })).toBeNull();
    expect(checkSlideContentExclusion({ htmlContent: null, url: 'https://x' })).toBeNull();
    expect(checkSlideContentExclusion({})).toBeNull();
  });
});

describe('checkSlidePartnerVote (slide_slide_partner.py:24-27)', () => {
  test('the vote is -1, 0 or 1, and NULL passes', () => {
    for (const vote of [-1, 0, 1, null]) {
      expect(checkSlidePartnerVote(vote)).toBeNull();
    }
    expect(checkSlidePartnerVote(2)).toEqual({
      constraint: 'slide.slide.partner._check_vote',
      message: 'The vote must be 1, 0 or -1.',
    });
  });
});

describe('checkChannelPartnerCompletion (slide_channel_partner.py:41-44)', () => {
  test('the completion is a percentage', () => {
    for (const completion of [0, 50, 100, null]) {
      expect(checkChannelPartnerCompletion(completion)).toBeNull();
    }
    for (const completion of [-1, 101]) {
      expect(checkChannelPartnerCompletion(completion)).toEqual({
        constraint: 'slide.channel.partner._check_completion',
        message: 'The completion of a channel is a percentage and should be between 0% and 100%.',
      });
    }
  });
});
