import { describe, expect, test } from 'bun:test';

import { buildShareUrl } from '../builder';

describe('share urls', () => {
  // onShareArticleClick (website_blog.js).
  const input = { articleUrl: 'https://example.com/blog/news/hello', title: 'Hello & co' };

  test('twitter embeds the message text', () => {
    expect(buildShareUrl('twitter', input)).toBe(
      'https://twitter.com/intent/tweet?tw_p=tweetbutton&text=' +
        encodeURIComponent(
          'Amazing blog article: Hello & co! Check it live: https://example.com/blog/news/hello',
        ),
    );
  });

  test('facebook and linkedin share the article url', () => {
    expect(buildShareUrl('facebook', input)).toBe(
      'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(input.articleUrl),
    );
    expect(buildShareUrl('linkedin', input)).toBe(
      'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(input.articleUrl),
    );
  });

  test('google has no branch and opens an empty url', () => {
    expect(buildShareUrl('google', input)).toBe('');
    expect(buildShareUrl('unknown', input)).toBe('');
  });
});
