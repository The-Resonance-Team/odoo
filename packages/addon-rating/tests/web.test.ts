import { describe, expect, test } from 'bun:test';

import {
  THREAD_RATING_DEFAULTS,
  computeMessageIsEmpty,
  convertLineBreakToBr,
  markupFeedback,
  messageRemoveParams,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/static/src
//   rating_model.js markupFeedback :18-21 (convertLineBreakToBr from
//   mail/static/src/utils/common/format.js:404-406 and web htmlEscape),
//   message_model_patch.js :12-18, thread_model_patch.js :7-15.

describe('convertLineBreakToBr', () => {
  test('replaces each line break with a br tag', () => {
    expect(convertLineBreakToBr('hello\nworld')).toBe('hello<br/>world');
    expect(convertLineBreakToBr('a\r\nb')).toBe('a<br/><br/>b');
  });

  test('escapes the content like the Odoo owl htmlEscape', () => {
    expect(convertLineBreakToBr('<b> & "q" \'s\' \u0060t\u0060')).toBe(
      '&lt;b&gt; &amp; &quot;q&quot; &#x27;s&#x27; &#x60;t&#x60;',
    );
  });
});

describe('markupFeedback', () => {
  test('is the line-break conversion of the feedback', () => {
    expect(markupFeedback('one\ntwo')).toBe('one<br/>two');
    expect(markupFeedback('one\ntwo')).toBe(convertLineBreakToBr('one\ntwo'));
  });
});

describe('computeMessageIsEmpty', () => {
  test('extends the parent emptiness with the rating fields', () => {
    expect(computeMessageIsEmpty(true, null, null)).toBe(true);
    expect(computeMessageIsEmpty(true, 1, null)).toBe(false);
    expect(computeMessageIsEmpty(true, null, 5)).toBe(false);
    expect(computeMessageIsEmpty(false, null, null)).toBe(false);
  });
});

describe('messageRemoveParams', () => {
  test('adds rating_value false to the removal params', () => {
    expect(messageRemoveParams({ body: 'x', rating_value: 5 })).toEqual({
      body: 'x',
      rating_value: false,
    });
  });
});

describe('THREAD_RATING_DEFAULTS', () => {
  test('declares the three optional thread fields', () => {
    expect(Object.keys(THREAD_RATING_DEFAULTS)).toEqual([
      'rating_avg',
      'rating_count',
      'rating_stats',
    ]);
    expect(Object.values(THREAD_RATING_DEFAULTS)).toEqual([undefined, undefined, undefined]);
  });
});
