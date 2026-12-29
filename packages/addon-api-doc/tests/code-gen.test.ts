import { describe, expect, test } from 'bun:test';

import { LANGUAGES, createRequestCode, noQuotesStringify } from '../index';

// Odoo 20 source: addons/api_doc/static/src/utils/doc_code_gen.js
// LANGUAGES :1-6, noQuotesStringify :8-11, createRequestCode :13-104.
// The Odoo JS test "Request editor" exercises the JSON and javascript output.

const url = 'http://localhost:8069/json/2/res.partner/search';

describe('LANGUAGES', () => {
  test('maps the four languages, cURL to bash', () => {
    expect(LANGUAGES).toEqual({
      json: 'json',
      javascript: 'javascript',
      python: 'python',
      cURL: 'bash',
    });
  });
});

describe('noQuotesStringify', () => {
  test('unquotes object keys but not string values', () => {
    const out = noQuotesStringify({ a: 1, nested: { b: 'x' } });
    expect(out).toContain('a: 1');
    expect(out).toContain('nested: {');
    expect(out).toContain('b: "x"');
    expect(out).not.toContain('"a":');
  });
});

describe('createRequestCode', () => {
  const requestObj = { domain: [['display_name', 'ilike', 'a%']], limit: 1 };

  test('json inlines the domain array', () => {
    const code = createRequestCode({ language: 'json', url, requestObj });
    expect(code).toContain('"domain": [["display_name","ilike","a%"]]');
    expect(code).toContain('"limit": 1');
    expect(code).not.toContain('__inline_json__');
  });

  test('javascript produces the async fetch snippet', () => {
    const code = createRequestCode({ language: 'javascript', url, requestObj });
    expect(code).toStartWith('(async () => {');
    expect(code).toContain(`fetch("${url}", request)`);
    expect(code).toContain('body: JSON.stringify({');
    expect(code).toContain('domain: [');
    expect(code).toEndWith('})();');
  });

  test('cURL produces a curl command with the bearer placeholder', () => {
    const code = createRequestCode({ language: 'cURL', url, requestObj });
    expect(code).toStartWith(`curl '${url}'\\\n  -X POST \\\n  --oauth2-bearer YOUR_API_KEY`);
    expect(code).toContain(`-d '${JSON.stringify(requestObj)}'`);
  });

  test('python produces a requests snippet with None for null', () => {
    const code = createRequestCode({ language: 'python', url, requestObj: { a: null, b: 1 } });
    expect(code).toContain('import requests');
    expect(code).toContain(`"${url}"`);
    expect(code).toContain('"a": None');
    expect(code).toContain('"b": 1');
  });

  test('an unknown language has no example', () => {
    expect(createRequestCode({ language: 'klingon', url, requestObj })).toBeUndefined();
  });
});
