import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { localName, parseXml, serializeXml } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_account_edi_ubl_cii_tests/tests/test_files.
const FIXTURES = join(import.meta.dir, 'fixtures');

function fixtureFiles(directory: string = FIXTURES): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return fixtureFiles(path);
    }
    return entry.name.endsWith('.xml') ? [path] : [];
  });
}

describe('parseXml on the Odoo fixtures', () => {
  for (const path of fixtureFiles()) {
    const name = relative(FIXTURES, path);

    test(`parses and re-serializes ${name}`, () => {
      const source = readFileSync(path, 'utf8');
      const tree = parseXml(source);
      expect(tree.parent).toBeNull();
      expect(localName(tree.tag)).not.toBe('');

      const serialized = serializeXml(tree);
      const reparsed = parseXml(serialized);
      expect(serializeXml(reparsed)).toBe(serialized);
    });
  }
});

describe('parseXml syntax', () => {
  test('resolves namespaces to lxml-style tags', () => {
    const tree = parseXml(
      `<Invoice xmlns="urn:ubl:invoice" xmlns:cbc="urn:ubl:cbc"><cbc:ID>1</cbc:ID></Invoice>`,
    );
    expect(tree.tag).toBe('{urn:ubl:invoice}Invoice');
    expect(tree.children[0]?.tag).toBe('{urn:ubl:cbc}ID');
    expect(tree.children[0]?.text).toBe('1');
  });

  test('keeps text, tails and attributes apart', () => {
    const tree = parseXml(`<a x="1 &amp; 2">before<b/>after</a>`);
    expect(tree.attrib).toEqual({ x: '1 & 2' });
    expect(tree.text).toBe('before');
    expect(tree.children[0]?.tail).toBe('after');
  });

  test('reads CDATA as text and drops comments', () => {
    const tree = parseXml('<a><!-- note --><![CDATA[<raw>]]></a>');
    expect(tree.text).toBe('<raw>');
    expect(tree.children).toHaveLength(0);
  });

  test('reads numeric entities', () => {
    expect(parseXml('<a>&#65;&#x42;</a>').text).toBe('AB');
  });

  test('rejects malformed documents', () => {
    expect(() => parseXml('<a><b></a>')).toThrow();
    expect(() => parseXml('<a>')).toThrow();
    expect(() => parseXml('')).toThrow();
    expect(() => parseXml('<a>&unknown;</a>')).toThrow();
    expect(() => parseXml('<p:a/>')).toThrow();
  });
});
