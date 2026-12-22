import { describe, expect, test } from 'bun:test';

import {
  attribute,
  findAll,
  findChild,
  findPath,
  parseXml,
  pathText,
} from '@odoo/addon-l10n-pl-edi';

const DOCUMENT = `<?xml version="1.0" encoding="utf-8"?>
<!-- a comment before the root -->
<root xmlns:x="urn:x">
  <x:item id="1" name="a &amp; b">hello &lt;world&gt; &#65;&#x42;</x:item>
  <empty/>
  <nested><value>42</value></nested>
  <multi><![CDATA[a & b <raw>]]></multi>
  <self-closing attr='single' />
</root>`;

describe('minimal XML reader', () => {
  test('elements keep their written name and expose the local name', () => {
    const root = parseXml(DOCUMENT);
    expect(root.name).toBe('root');
    expect(root.localName).toBe('root');
    const item = findChild(root, 'item');
    expect(item?.name).toBe('x:item');
    expect(item?.localName).toBe('item');
  });

  test('text decodes entities and CDATA stays raw', () => {
    const root = parseXml(DOCUMENT);
    expect(findChild(root, 'item')?.text).toBe('hello <world> AB');
    expect(findChild(root, 'multi')?.text).toBe('a & b <raw>');
  });

  test('attributes are decoded, double or single quoted', () => {
    const root = parseXml(DOCUMENT);
    const item = findChild(root, 'item');
    expect(item && attribute(item, 'id')).toBe('1');
    expect(item && attribute(item, 'name')).toBe('a & b');
    expect(attribute(findChild(root, 'self-closing')!, 'attr')).toBe('single');
  });

  test('path lookups follow direct children only', () => {
    const root = parseXml(DOCUMENT);
    expect(pathText(root, 'nested', 'value')).toBe('42');
    expect(pathText(root, 'value')).toBeNull();
    expect(findPath(root, 'missing', 'value')).toBeNull();
    expect(findAll(root, 'item')).toHaveLength(1);
    expect(findAll(root, 'nested')).toHaveLength(1);
  });

  test('an empty element has no text value', () => {
    const root = parseXml(DOCUMENT);
    expect(pathText(root, 'empty')).toBeNull();
  });

  test('malformed documents throw', () => {
    expect(() => parseXml('<a><b></a>')).toThrow('Mismatched XML closing tag');
    expect(() => parseXml('<a/><b/>')).toThrow('exactly one root');
    expect(() => parseXml('no tags')).toThrow('exactly one root');
    expect(() => parseXml('<a>')).toThrow('exactly one root');
  });
});
