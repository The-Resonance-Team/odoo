import { describe, expect, test } from 'bun:test';

import { adaptVersion, isValidModuleName, manifestVersion } from '../index';

// Odoo 20 source: odoo-old/odoo/modules/module.py (adapt_version 579-596,
// Manifest.version 218-223, MODULE_NAME_RE 56).
const SERIES = '20.0';

describe('adaptVersion (module.py:579-596)', () => {
  test('prefixes the series to versions of at most three parts', () => {
    expect(adaptVersion('1.0', SERIES)).toBe('20.0.1.0');
    expect(adaptVersion('1.0.0', SERIES)).toBe('20.0.1.0.0');
  });

  test('keeps versions that already start with the series', () => {
    expect(adaptVersion('20.0', SERIES)).toBe('20.0');
    expect(adaptVersion('20.0.1', SERIES)).toBe('20.0.1');
    expect(adaptVersion('20.0.1.0', SERIES)).toBe('20.0.1.0');
    expect(adaptVersion('20.0.1.0.0', SERIES)).toBe('20.0.1.0.0');
  });

  test('does not prefix versions of four or five parts', () => {
    expect(adaptVersion('1.0.0.0', SERIES)).toBe('1.0.0.0');
    expect(adaptVersion('1.0.0.0.0', SERIES)).toBe('1.0.0.0.0');
  });

  test('rejects versions with fewer than two or more than five parts', () => {
    expect(() => adaptVersion('1', SERIES)).toThrow('must have between 2 and 5 parts');
    expect(() => adaptVersion('1.0.0.0.0.0', SERIES)).toThrow('must have between 2 and 5 parts');
  });

  test('rejects non-integer parts', () => {
    expect(() => adaptVersion('foo.1', SERIES)).toThrow('Invalid version');
    expect(() => adaptVersion('1.bar', SERIES)).toThrow('Invalid version');
    expect(() => adaptVersion('1.', SERIES)).toThrow('Invalid version');
  });

  test('every part after the first must still parse', () => {
    // '20.0a.1' starts with the series, but '0a' is not an integer.
    expect(() => adaptVersion('20.0a.1', SERIES)).toThrow('Invalid version');
  });
});

describe('manifestVersion (module.py:218-223)', () => {
  test('normalizes the manifest version', () => {
    expect(manifestVersion('1.0', SERIES)).toBe('20.0.1.0');
    expect(manifestVersion('20.0.2.1', SERIES)).toBe('20.0.2.1');
  });

  test('defaults to the canonical 1.0 version', () => {
    expect(manifestVersion(undefined, SERIES)).toBe('20.0.1.0');
  });

  test('falls back to 1.0 when the version cannot be parsed', () => {
    expect(manifestVersion('not-a-version', SERIES)).toBe('20.0.1.0');
  });
});

describe('isValidModuleName (module.py:56)', () => {
  test('accepts word characters up to 256 characters', () => {
    expect(isValidModuleName('foo')).toBe(true);
    expect(isValidModuleName('foo_bar1')).toBe(true);
    expect(isValidModuleName('a'.repeat(256))).toBe(true);
    expect(isValidModuleName('a'.repeat(257))).toBe(false);
  });

  test('rejects empty names and non-word characters', () => {
    expect(isValidModuleName('')).toBe(false);
    expect(isValidModuleName('foo-bar')).toBe(false);
    expect(isValidModuleName('foo/bar')).toBe(false);
    expect(isValidModuleName('foo bar')).toBe(false);
  });
});
