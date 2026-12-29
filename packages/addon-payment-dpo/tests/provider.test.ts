import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  getDefaultPaymentMethodCodes,
  parseResponseContent,
} from '../index';

// Transcribed from odoo-old/addons/payment_dpo/models/payment_provider.py
// (pinned 67611077d3ee).

describe('provider request helpers', () => {
  test('DPO uses the v6 base URL and XML headers', () => {
    // Lines 36-46.
    expect(buildRequestUrl('dpo')).toBe('https://secure.3gdirectpay.com/API/v6/');
    expect(buildRequestHeaders('dpo')).toEqual({
      'Content-Type': 'application/xml; charset=utf-8',
    });
  });

  test('another provider falls back to the generic helpers', () => {
    expect(buildRequestUrl('stripe')).toBeNull();
    expect(buildRequestHeaders('stripe')).toBeNull();
  });

  test('DPO activates card and mobile by default', () => {
    // Lines 27-32 and const.py:14.
    expect(getDefaultPaymentMethodCodes('dpo')).toEqual(['card', 'mobile']);
  });

  test('another provider keeps its own defaults', () => {
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('parseResponseContent', () => {
  test('maps the root children like ElementTree', () => {
    // Lines 48-54: {element.tag: element.text for element in root}.
    const content = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <Result>000</Result>
  <ResultExplanation>Transaction Paid &amp; Settled</ResultExplanation>
  <TransToken>T-123</TransToken>
  <Empty></Empty>
  <SelfClosing/>
  <Nested><Inner>ignored</Inner></Nested>
  <Result>002</Result>
</API3G>`;
    expect(parseResponseContent('dpo', content)).toEqual({
      Result: '002',
      ResultExplanation: 'Transaction Paid & Settled',
      TransToken: 'T-123',
      Empty: null,
      SelfClosing: null,
      Nested: null,
    });
  });

  test('keeps whitespace and only the leading text of an element', () => {
    const content = '<API3G><Spaced>  kept  </Spaced><Tail>pre<B>x</B>post</Tail></API3G>';
    expect(parseResponseContent('dpo', content)).toEqual({
      Spaced: '  kept  ',
      Tail: 'pre',
    });
  });

  test('decodes CDATA, predefined entities and character references', () => {
    const content =
      '<API3G><Message><![CDATA[hello <world>]]></Message>' +
      '<Ref>&#48;&#x1F600;</Ref><Plain>&lt;ok&gt;</Plain></API3G>';
    expect(parseResponseContent('dpo', content)).toEqual({
      Message: 'hello <world>',
      Ref: '0😀',
      Plain: '<ok>',
    });
  });

  test('another provider falls back to the generic parser', () => {
    expect(parseResponseContent('stripe', '<API3G/>')).toBeNull();
  });

  test('throws on malformed XML like ElementTree', () => {
    expect(() => parseResponseContent('dpo', '<API3G>')).toThrow();
    expect(() => parseResponseContent('dpo', '<API3G><A>x</B></API3G>')).toThrow();
    expect(() => parseResponseContent('dpo', '<API3G><A>&nbsp;</A></API3G>')).toThrow();
  });
});
