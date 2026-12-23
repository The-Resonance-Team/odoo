import { describe, expect, test } from 'bun:test';

import { applyXpathSpecs, compareXmlTrees, parseXml, parseXpathSpecs } from '../index';
import { readFixture } from './fixture';

describe('parseXpathSpecs and applyXpathSpecs', () => {
  test('parses the expr and position of every xpath', () => {
    const specs = parseXpathSpecs(`
      <xpath expr="./*[local-name()='ID']" position="replace">
        <cbc:ID xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">___ignore___</cbc:ID>
      </xpath>
      <xpath expr=".//*[local-name()='PaymentID']" position="attributes">
        <attribute name="mimeCode">application/pdf</attribute>
      </xpath>
    `);
    expect(specs.map((spec) => [spec.expr, spec.position])).toEqual([
      ["./*[local-name()='ID']", 'replace'],
      [".//*[local-name()='PaymentID']", 'attributes'],
    ]);
  });

  test('replace swaps the located node for the spec content', () => {
    const tree = parseXml('<a><b>1</b><c>2</c></a>');
    const specs = parseXpathSpecs(
      `<xpath expr="./*[local-name()='b']" position="replace"><b>___ignore___</b></xpath>`,
    );
    const result = applyXpathSpecs(tree, specs);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tree.children.map((child) => [child.tag, child.text])).toEqual([
        ['b', '___ignore___'],
        ['c', '2'],
      ]);
      expect(tree.children[0]?.text).toBe('1');
    }
  });

  test('attributes sets and removes attributes', () => {
    const tree = parseXml('<a><b old="x"/></a>');
    const specs = parseXpathSpecs(`
      <xpath expr="./*[local-name()='b']" position="attributes">
        <attribute name="old"></attribute>
        <attribute name="mimeCode">application/pdf</attribute>
      </xpath>
    `);
    const result = applyXpathSpecs(tree, specs);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tree.children[0]?.attrib).toEqual({ mimeCode: 'application/pdf' });
    }
  });

  test('the real UBL invoice xpaths only patch ignored values', () => {
    const tree = parseXml(readFixture('from_odoo/bis3_out_invoice.xml'));
    const specs = parseXpathSpecs(`
      <xpath expr="./*[local-name()='ID']" position="replace">
        <cbc:ID xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">___ignore___</cbc:ID>
      </xpath>
      <xpath expr=".//*[local-name()='InvoiceLine'][1]/*[local-name()='ID']" position="replace">
        <cbc:ID xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">___ignore___</cbc:ID>
      </xpath>
      <xpath expr=".//*[local-name()='PaymentMeans']/*[local-name()='PaymentID']" position="replace">
        <cbc:PaymentID xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">___ignore___</cbc:PaymentID>
      </xpath>
    `);
    const result = applyXpathSpecs(tree, specs);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(compareXmlTrees(tree, result.tree)).toEqual([]);
    }
  });

  test("an unlocatable spec fails with Odoo's message", () => {
    const tree = parseXml('<a><b/></a>');
    const specs = parseXpathSpecs(
      `<xpath expr="./*[local-name()='missing']" position="replace"><b/></xpath>`,
    );
    expect(applyXpathSpecs(tree, specs)).toEqual({
      ok: false,
      message: 'Element "./*[local-name()=\'missing\']" cannot be located in parent view',
    });
  });

  test('an unported position fails instead of being guessed', () => {
    const tree = parseXml('<a><b/></a>');
    const specs = parseXpathSpecs(
      `<xpath expr="./*[local-name()='b']" position="inside"><c/></xpath>`,
    );
    expect(applyXpathSpecs(tree, specs).ok).toBe(false);
  });
});
