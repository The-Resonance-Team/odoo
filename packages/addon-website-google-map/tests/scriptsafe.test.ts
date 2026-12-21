import { describe, expect, test } from 'bun:test';

import { dumpScriptSafe } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/json.py, JSON.dumps and _ScriptSafe
// (JSON_SCRIPTSAFE_MAPPER). Used at
// addons/website_google_map/controllers/main.py:71.

describe('dumpScriptSafe', () => {
  test('escapes the HTML-unsafe characters', () => {
    expect(dumpScriptSafe('<script>')).toBe('"\\u003cscript\\u003e"');
    expect(dumpScriptSafe('a & b')).toBe('"a \\u0026 b"');
  });

  test('escapes the JavaScript line separators', () => {
    expect(dumpScriptSafe('\u2028\u2029')).toBe('"\\u2028\\u2029"');
  });

  test('escapes non-ASCII like ensure_ascii=True', () => {
    expect(dumpScriptSafe('é')).toBe('"\\u00e9"');
    expect(dumpScriptSafe('😀')).toBe('"\\ud83d\\ude00"');
  });

  test('keeps JSON structure and normal escaping', () => {
    expect(dumpScriptSafe({ a: [1, true, null], b: 'x"y' })).toBe(
      '{"a":[1,true,null],"b":"x\\"y"}',
    );
  });

  test('a non-serializable value raises', () => {
    expect(() => dumpScriptSafe(undefined)).toThrow(/not JSON serializable/);
  });
});
