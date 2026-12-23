import { describe, expect, test } from 'bun:test';

import { localName, parseXml, selectXmlNodes, XmlPathError } from '../index';
import { readFixture } from './fixture';

const bis3 = () => parseXml(readFixture('from_odoo/bis3_out_invoice.xml'));

describe('selectXmlNodes', () => {
  test('a {*}Name step matches a direct child in any namespace', () => {
    const nodes = selectXmlNodes(bis3(), '{*}ID');
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.text).toBe('INV/2017/01/0002');
  });

  test('a descendant step counts the invoice lines', () => {
    const nodes = selectXmlNodes(bis3(), ".//*[local-name()='InvoiceLine']");
    expect(nodes).toHaveLength(3);
  });

  test('a positional predicate applies per context node', () => {
    const second = selectXmlNodes(
      bis3(),
      ".//*[local-name()='InvoiceLine'][2]/*[local-name()='ID']",
    );
    expect(second).toHaveLength(1);
    expect(second[0]?.text).toBe('902');
  });

  test('the Odoo de test paths select real nodes', () => {
    const tree = bis3();
    expect(selectXmlNodes(tree, './/{*}Country/{*}IdentificationCode').length).toBeGreaterThan(0);
    expect(localName(selectXmlNodes(tree, './/{*}Country')[0]?.tag ?? '')).toBe('Country');
  });

  test('an unsupported expression is rejected, not guessed', () => {
    expect(() => selectXmlNodes(bis3(), ".//*[@name='ID']")).toThrow(XmlPathError);
    expect(() => selectXmlNodes(bis3(), 'cac:InvoiceLine')).toThrow(XmlPathError);
  });
});
