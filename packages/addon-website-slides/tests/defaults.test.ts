import { describe, expect, test } from 'bun:test';

import {
  CHANNEL_DEFAULTS,
  SLIDE_CHANNEL_TAG_DEFAULTS,
  SLIDE_CHANNEL_TAG_GROUP_DEFAULTS,
  SLIDE_DEFAULTS,
  copyChannelData,
  isHtmlEmpty,
  populateDescriptionShort,
  prepareSlideCreateValues,
  prepareSlideWriteValues,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:71-193,486-534 and
// slide_slide.py:53-100,606-683; odoo/tools/mail.py:532-545.

describe('field defaults', () => {
  test('channel defaults', () => {
    expect(CHANNEL_DEFAULTS).toEqual({
      channelType: 'training',
      sequence: 10,
      color: 0,
      promoteStrategy: 'latest',
      enroll: 'public',
      visibility: 'public',
      karmaGenChannelRank: 5,
      karmaGenChannelFinish: 10,
      karmaReview: 10,
      karmaSlideComment: 3,
      karmaSlideVote: 3,
    });
  });

  test('slide and tag defaults', () => {
    expect(SLIDE_DEFAULTS).toEqual({
      sequence: 0,
      slideCategory: 'document',
      sourceType: 'local_file',
      isPreview: false,
      isCategory: false,
      quizRewards: [10, 7, 5, 2],
    });
    expect(SLIDE_CHANNEL_TAG_DEFAULTS).toEqual({ sequence: 10 });
    expect(SLIDE_CHANNEL_TAG_GROUP_DEFAULTS).toEqual({ sequence: 10, isPublished: true });
  });
});

describe('isHtmlEmpty (odoo/tools/mail.py:532-545)', () => {
  test('empty and formatting-only HTML is empty', () => {
    for (const html of [
      null,
      '',
      '<p><br></p>',
      '<p> </p>',
      '<div><span></span></div>',
      '&nbsp;',
    ]) {
      expect(isHtmlEmpty(html)).toBe(true);
    }
  });

  test('text or an icon makes it non-empty', () => {
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
    expect(isHtmlEmpty('<p style="color:red">text</p>')).toBe(false);
    expect(isHtmlEmpty('<span class="fa fa-star"></span>')).toBe(false);
  });
});

describe('populateDescriptionShort (slide_channel.py:486-507)', () => {
  test('an empty short description is filled with the description', () => {
    expect(
      populateDescriptionShort({ description: '<p>A</p>', descriptionShort: null, existing: {} }),
    ).toBe('<p>A</p>');
  });

  test('an existing short description is kept', () => {
    expect(
      populateDescriptionShort({
        description: '<p>A</p>',
        descriptionShort: '<p>B</p>',
        existing: {},
      }),
    ).toBe('<p>B</p>');
  });

  test('a short description that differs from the stored one is not overwritten', () => {
    expect(
      populateDescriptionShort({
        description: '<p>A</p>',
        descriptionShort: null,
        existing: { en_US: { description: '<p>A</p>', descriptionShort: '<p>B</p>' } },
      }),
    ).toBe('');
  });

  test('an empty description changes nothing', () => {
    expect(
      populateDescriptionShort({ description: null, descriptionShort: null, existing: {} }),
    ).toBeNull();
  });

  test('translations are filled per language and stay a dictionary', () => {
    expect(
      populateDescriptionShort({
        description: { en_US: '<p>A</p>', fr_FR: '<p>B</p>' },
        descriptionShort: { en_US: '', fr_FR: '' },
        existing: {},
      }),
    ).toEqual({ en_US: '<p>A</p>', fr_FR: '<p>B</p>' });
  });
});

describe('copyChannelData (slide_channel.py:528-534)', () => {
  test('a members-only channel forces invite unless enroll is provided', () => {
    expect(
      copyChannelData({ visibility: 'members', currentEnroll: 'public', enrollProvided: false }),
    ).toBe('invite');
    expect(
      copyChannelData({ visibility: 'members', currentEnroll: 'public', enrollProvided: true }),
    ).toBe('public');
    expect(
      copyChannelData({ visibility: 'public', currentEnroll: 'invite', enrollProvided: false }),
    ).toBe('invite');
  });
});

describe('prepareSlideCreateValues (slide_slide.py:606-640)', () => {
  const now = new Date('2026-12-20T12:00:00Z');

  test('a category is a published preview', () => {
    expect(
      prepareSlideCreateValues({
        channelCanPublish: false,
        isCategory: true,
        isPreview: false,
        isPublished: false,
        publishedDate: null,
        now,
      }),
    ).toEqual({ isPreview: true, isPublished: true, publishedDate: now });
  });

  test('a published slide without date is dated now, even without publish rights', () => {
    expect(
      prepareSlideCreateValues({
        channelCanPublish: false,
        isCategory: false,
        isPreview: false,
        isPublished: true,
        publishedDate: null,
        now,
      }).publishedDate,
    ).toBe(now);
  });

  test('without publish rights, a given date is dropped', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(
      prepareSlideCreateValues({
        channelCanPublish: false,
        isCategory: false,
        isPreview: false,
        isPublished: false,
        publishedDate: date,
        now,
      }).publishedDate,
    ).toBeNull();
    expect(
      prepareSlideCreateValues({
        channelCanPublish: true,
        isCategory: false,
        isPreview: false,
        isPublished: false,
        publishedDate: date,
        now,
      }).publishedDate,
    ).toBe(date);
  });
});

describe('prepareSlideWriteValues (slide_slide.py:642-683)', () => {
  test('a category forces preview and publication', () => {
    expect(prepareSlideWriteValues({ isCategory: true })).toEqual({
      isPreview: true,
      isPublished: true,
    });
  });

  test('changing the category clears the incompatible content', () => {
    expect(prepareSlideWriteValues({ slideCategory: 'article' })).toEqual({ url: null });
    expect(prepareSlideWriteValues({ slideCategory: 'document' })).toEqual({ htmlContent: null });
  });

  test('an explicitly written value is kept', () => {
    expect(prepareSlideWriteValues({ slideCategory: 'article', url: 'https://x' })).toEqual({});
    expect(prepareSlideWriteValues({ slideCategory: 'document', htmlContent: '<p>x</p>' })).toEqual(
      {},
    );
  });

  test('no category change prepares nothing', () => {
    expect(prepareSlideWriteValues({ url: 'https://x' })).toEqual({});
  });
});
