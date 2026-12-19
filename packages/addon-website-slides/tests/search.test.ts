import { describe, expect, test } from 'bun:test';

import {
  channelSearchDetail,
  channelSearchRenderResult,
  formatDuration,
  slideSearchDetail,
  slideSearchIcon,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:1059-1107,
// slide_slide.py:1339-1377, odoo/tools/misc.py:1627-1638.

describe('formatDuration (odoo/tools/misc.py:1627-1638)', () => {
  test('hours as HH:MM', () => {
    expect(formatDuration(1.5)).toBe('01:30');
    expect(formatDuration(0.5)).toBe('00:30');
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(-1.5)).toBe('-01:30');
  });

  test('minutes round (halves to even) and 60 rolls over', () => {
    expect(formatDuration(0.5 / 60)).toBe('00:00');
    expect(formatDuration(1.999)).toBe('02:00');
  });
});

describe('channelSearchDetail (slide_channel.py:1059-1098)', () => {
  const websiteDomain = [['website_id', 'in', [1, false]]] as const;

  test('the base domain is the website and visibility', () => {
    const detail = channelSearchDetail({ websiteDomain });
    expect(detail.baseDomain).toEqual([websiteDomain, [['is_visible', '=', true]]]);
    expect(detail.model).toBe('slide.channel');
    expect(detail.icon).toBe('school');
    expect(detail.groupName).toBe('Courses');
    expect(detail.sequence).toBe(80);
    expect(detail.searchFields).toEqual(['name', 'tag_ids.name', 'description_short']);
    expect(detail.fetchFields).toEqual(['name', 'website_url', 'total_time', 'description_short']);
    expect(Object.keys(detail.mapping)).toEqual([
      'name',
      'website_url',
      'search_item_metadata',
      'image_url',
      'tags',
      'description',
    ]);
  });

  test('my, tags and a slide category narrow the domain', () => {
    const detail = channelSearchDetail({
      websiteDomain,
      isMember: true,
      tagIdsByGroup: [[1n], [2n, 3n]],
      slideCategory: 'video',
      modelFieldNames: ['nbr_video'],
    });
    expect(detail.baseDomain).toEqual([
      websiteDomain,
      [['is_visible', '=', true]],
      [['is_member', '=', true]],
      [['tag_ids', 'in', [1n]]],
      [['tag_ids', 'in', [2n, 3n]]],
      [['nbr_video', '>', 0]],
    ]);
  });

  test('a slide category the model does not have is ignored', () => {
    const detail = channelSearchDetail({
      websiteDomain,
      slideCategory: 'video',
      modelFieldNames: ['nbr_document'],
    });
    expect(detail.baseDomain).toEqual([websiteDomain, [['is_visible', '=', true]]]);
  });
});

describe('slideSearchDetail (slide_slide.py:1339-1358)', () => {
  const websiteDomain = [['website_id', 'in', [1, false]]] as const;

  test('the domain is the website and the order follows the request', () => {
    expect(slideSearchDetail({ websiteDomain, order: 'name desc' }).baseDomain).toEqual([
      websiteDomain,
    ]);
    expect(slideSearchDetail({ websiteDomain, order: 'name desc' }).order).toBe(
      'name desc, id desc',
    );
    expect(slideSearchDetail({ websiteDomain, order: 'sequence asc' }).order).toBe(
      'name asc, id desc',
    );
  });

  test('the detail carries its own icon and mapping', () => {
    const detail = slideSearchDetail({ websiteDomain, order: '' });
    expect(detail.model).toBe('slide.slide');
    expect(detail.icon).toBe('shopping_cart');
    expect(detail.groupName).toBe('Course Slides');
    expect(detail.sequence).toBe(70);
    expect(detail.mapping.website_url).toEqual({ name: 'url', type: 'text', truncate: false });
  });
});

describe('channelSearchRenderResult (slide_channel.py:1100-1107)', () => {
  test('tags, image URL and formatted duration', () => {
    expect(
      channelSearchRenderResult({ id: 5n, tags: [{ id: 1n, name: 'T' }], totalTime: 1.5 }),
    ).toEqual({
      tagIds: [{ id: 1n, name: 'T' }],
      imageUrl: '/web/image/slide.channel/5/image_128',
      totalTime: '01:30',
    });
  });

  test('a zero duration is kept as a number', () => {
    expect(channelSearchRenderResult({ id: 5n, tags: [], totalTime: 0 }).totalTime).toBe(0);
  });
});

describe('slideSearchIcon (slide_slide.py:1360-1377)', () => {
  test('the category chooses the icon', () => {
    expect(slideSearchIcon('video')).toBe('play_circle');
    expect(slideSearchIcon('presentation')).toBe('picture_as_pdf');
    expect(slideSearchIcon('document')).toBe('picture_as_pdf');
    expect(slideSearchIcon('unknown')).toBe('description');
  });
});
