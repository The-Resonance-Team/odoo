import { describe, expect, test } from 'bun:test';

import { blogPostSamples, computeFieldNames, mergeSamples } from '../index';

describe('website.snippet.filter samples', () => {
  test('blogPostSamples are six posts, one day further apart each', () => {
    // _get_hardcoded_sample (website_snippet_filter.py:12-58).
    const samples = blogPostSamples('2025-02-10');
    expect(samples).toHaveLength(6);
    expect(samples.map((sample) => sample.published_date)).toEqual([
      '2025-02-09',
      '2025-02-08',
      '2025-02-07',
      '2025-02-06',
      '2025-02-05',
      '2025-02-04',
    ]);
    expect(samples.map((sample) => sample.name)).toEqual([
      'Homeworking',
      'Smart Homes',
      'Asia',
      'Decoration',
      'Technology',
      'Meetings',
    ]);
    expect(samples[0]).toEqual({
      cover_properties:
        '{"background-image": "url(\'/website_blog/static/src/img/cover_3.webp\')", "resize_class": "o_record_has_cover o_half_screen_height", "opacity": "0"}',
      name: 'Homeworking',
      subtitle: 'How to stay productive',
      published_date: '2025-02-09',
      website_url: '',
    });
  });

  test('blogPostSamples clamp across a month boundary', () => {
    expect(blogPostSamples('2025-03-02').map((sample) => sample.published_date)).toEqual([
      '2025-03-01',
      '2025-02-28',
      '2025-02-27',
      '2025-02-26',
      '2025-02-25',
      '2025-02-24',
    ]);
  });

  test('mergeSamples zips to the longer list with modulo', () => {
    // The merge loop of _get_hardcoded_sample (:49-53).
    expect(mergeSamples([{ a: 1 }, { a: 2 }], [{ b: 'x' }, { b: 'y' }, { b: 'z' }])).toEqual([
      { a: 1, b: 'x' },
      { a: 2, b: 'y' },
      { a: 1, b: 'z' },
    ]);
    expect(mergeSamples([{ a: 1, shared: 'sample' }], [{ shared: 'data' }])).toEqual([
      { a: 1, shared: 'data' },
    ]);
  });

  test('computeFieldNames overrides blog post field names', () => {
    // default_get (website_snippet_filter.py:60-63).
    expect(computeFieldNames({ field_names: 'name' }, 'blog.post')).toEqual({
      field_names: 'name,teaser,subtitle',
    });
    expect(computeFieldNames({ field_names: 'name' }, 'product.template')).toEqual({
      field_names: 'name',
    });
    expect(computeFieldNames({ other: 1 }, 'blog.post')).toEqual({ other: 1 });
  });
});
