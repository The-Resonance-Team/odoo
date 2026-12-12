import { describe, expect, test } from 'bun:test';

import {
  computeMessageHasSmsError,
  planSmsMessagePost,
  searchMessageHasSmsError,
  smsContentToRenderedHtml,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_thread.py and
// odoo-old/addons/sms/tools/sms_tools.py. Cases marked with an Odoo test cite
// odoo-old/addons/sms/tests/test_sms_composer.py or
// odoo-old/addons/test_mail_sms/tests/test_sms_post.py; the others are derived
// from the source.

describe('smsContentToRenderedHtml (sms_tools.py:8-14)', () => {
  test('escapes html and links the URL (test_message_post_sms_vs_notification case 1)', () => {
    // Expected inner HTML of the Odoo test's expected message body, before
    // message_post sanitizes the Markup (which is why Odoo's body shows no
    // entities for quotes).
    expect(
      smsContentToRenderedHtml(
        'Hello there, check this awesome <b>app</b> I found:<br/>https://odoo.com',
      ),
    ).toBe(
      'Hello there, check this awesome &lt;b&gt;app&lt;/b&gt; I found:&lt;br/&gt;' +
        '<a href="https://odoo.com" target="_blank" rel="noreferrer noopener">https://odoo.com</a>',
    );
  });

  test('links a URL already inside escaped markup (test_message_post_sms_vs_notification case 2)', () => {
    expect(
      smsContentToRenderedHtml(
        'Hello there, check this awesome <b>app</b> I found:<br/><a href="https://odoo.com">Here</a>',
      ),
    ).toBe(
      'Hello there, check this awesome &lt;b&gt;app&lt;/b&gt; I found:&lt;br/&gt;' +
        '&lt;a href=&#34;<a href="https://odoo.com" target="_blank" rel="noreferrer noopener">https://odoo.com</a>&#34;&gt;Here&lt;/a&gt;',
    );
  });

  test('every newline becomes a br', () => {
    expect(smsContentToRenderedHtml('a\nb\r\nc\rd')).toBe('a<br/>b<br/>c<br/>d');
  });

  test('escapes the five markupsafe characters', () => {
    expect(smsContentToRenderedHtml('a & b < c > d " e \' f')).toBe(
      'a &amp; b &lt; c &gt; d &#34; e &#39; f',
    );
  });

  test('a single URL among text is linked once', () => {
    expect(smsContentToRenderedHtml('go to https://odoo.com now')).toBe(
      'go to <a href="https://odoo.com" target="_blank" rel="noreferrer noopener">https://odoo.com</a> now',
    );
  });

  test('a URL with a query string is linked up to the query', () => {
    expect(smsContentToRenderedHtml('see https://odoo.com/path?q=hello now')).toBe(
      'see <a href="https://odoo.com/path?q=hello" target="_blank" rel="noreferrer noopener">https://odoo.com/path?q=hello</a> now',
    );
  });

  test('a trailing dot is not part of the URL', () => {
    expect(smsContentToRenderedHtml('see https://odoo.com.')).toBe(
      'see <a href="https://odoo.com" target="_blank" rel="noreferrer noopener">https://odoo.com</a>.',
    );
  });

  test('a non-http scheme is not linked', () => {
    expect(smsContentToRenderedHtml('mail me at mailto:test@example.com')).toBe(
      'mail me at mailto:test@example.com',
    );
  });
});

describe('planSmsMessagePost (mail_thread.py:47-53)', () => {
  test('an SMS message keeps the original body as sms_content (test_message_sms_body_sms_vs_notification)', () => {
    const plan = planSmsMessagePost('Hello\nhttps://odoo.com', 'sms');
    expect(plan.smsContent).toBe('Hello\nhttps://odoo.com');
    expect(plan.body).toBe(
      'Hello<br/><a href="https://odoo.com" target="_blank" rel="noreferrer noopener">https://odoo.com</a>',
    );
  });

  test('another message type is unchanged and has no sms_content', () => {
    expect(planSmsMessagePost('<p>Hello</p>', 'comment')).toEqual({
      body: '<p>Hello</p>',
      smsContent: null,
    });
  });
});

describe('computeMessageHasSmsError (mail_thread.py:20-40)', () => {
  test('a positive count flags the record, a zero or missing row does not', () => {
    const result = computeMessageHasSmsError(
      [1n, 2n, 3n],
      [
        [1n, 2],
        [2n, 0],
      ],
    );
    expect(result.get(1n)).toBe(true);
    expect(result.get(2n)).toBe(false);
    expect(result.get(3n)).toBe(false);
  });

  test('origin ids are the map keys, in the given order', () => {
    expect([...computeMessageHasSmsError([3n, 1n], [[1n, 1]]).keys()]).toEqual([3n, 1n]);
  });

  test('no records gives an empty map', () => {
    expect(computeMessageHasSmsError([], [[1n, 1]]).size).toBe(0);
  });
});

describe('searchMessageHasSmsError (mail_thread.py:42-45)', () => {
  test("the 'in' operator requires an SMS error and the current author", () => {
    expect(searchMessageHasSmsError('in', 5n)).toEqual([
      '&',
      ['message_ids.has_sms_error', '=', true],
      ['message_ids.author_id', '=', 5n],
    ]);
  });

  test('another operator is NotImplemented', () => {
    expect(searchMessageHasSmsError('not in', 5n)).toBeNull();
  });
});
