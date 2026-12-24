import { describe, expect, test } from 'bun:test';

import { XmlrpcMarshalError, type XmlrpcInput, dumpsXmlrpcResponse } from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/xmlrpc.py dumps :115-122 and
// the inherited xmlrpc.client.Marshaller dump methods.

function text(value: string): XmlrpcInput {
  return { type: 'string', value };
}

describe('dumpsXmlrpcResponse: parameters', () => {
  test('wraps one int in methodResponse/params/param', () => {
    expect(dumpsXmlrpcResponse([{ type: 'integer', value: 42 }])).toBe(
      [
        '<?xml version="1.0"?>',
        '<methodResponse>',
        '<params>',
        '<param>',
        '<value><int>42</int></value>',
        '</param>',
        '</params>',
        '</methodResponse>',
        '',
      ].join('\n'),
    );
  });

  test('escapes XML text and strips control characters', () => {
    expect(dumpsXmlrpcResponse([text('a<b & c>d\x01')])).toContain(
      '<value><string>a&lt;b &amp; c&gt;d</string></value>',
    );
  });

  test('a double always shows a decimal point', () => {
    expect(dumpsXmlrpcResponse([{ type: 'double', value: 1 }])).toContain(
      '<value><double>1.0</double></value>',
    );
    expect(dumpsXmlrpcResponse([{ type: 'double', value: 1.5 }])).toContain(
      '<value><double>1.5</double></value>',
    );
  });

  test('a boolean is 1 or 0', () => {
    expect(dumpsXmlrpcResponse([{ type: 'boolean', value: true }])).toContain(
      '<value><boolean>1</boolean></value>',
    );
    expect(dumpsXmlrpcResponse([{ type: 'boolean', value: false }])).toContain(
      '<value><boolean>0</boolean></value>',
    );
  });

  test('an empty string is an empty string element', () => {
    expect(dumpsXmlrpcResponse([text('')])).toContain('<value><string></string></value>');
  });

  test('serializes arrays and structs', () => {
    const xml = dumpsXmlrpcResponse([
      {
        type: 'array',
        value: [
          { type: 'integer', value: 1 },
          { type: 'struct', value: { k: text('v') } },
        ],
      },
    ]);
    expect(xml).toContain(
      [
        '<value><array><data>',
        '<value><int>1</int></value>',
        '<value><struct>',
        '<member>',
        '<name>k</name>',
        '<value><string>v</string></value>',
        '</member>',
        '</struct></value>',
        '</data></array></value>',
      ].join('\n'),
    );
  });

  test('a datetime is serialized as a string, not dateTime.iso8601', () => {
    const xml = dumpsXmlrpcResponse([
      { type: 'datetime', value: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)) },
    ]);
    expect(xml).toContain('<value><string>2026-01-02 03:04:05</string></value>');
    expect(xml).not.toContain('dateTime.iso8601');
  });

  test('none is rejected before any XML is written', () => {
    expect(() => dumpsXmlrpcResponse([{ type: 'none' }])).toThrow(XmlrpcMarshalError);
  });
});

describe('dumpsXmlrpcResponse: faults', () => {
  test('a numeric fault code is an int member', () => {
    const xml = dumpsXmlrpcResponse({ faultCode: 2, faultString: 'boom' });
    expect(xml).toContain(
      [
        '<fault>',
        '<value><struct>',
        '<member>',
        '<name>faultCode</name>',
        '<value><int>2</int></value>',
        '</member>',
        '<member>',
        '<name>faultString</name>',
        '<value><string>boom</string></value>',
        '</member>',
        '</struct></value>',
        '</fault>',
      ].join('\n'),
    );
  });

  test("the legacy handler's string fault code is a string member", () => {
    const xml = dumpsXmlrpcResponse({ faultCode: 'AccessDenied', faultString: 'nope' });
    expect(xml).toContain('<name>faultCode</name>\n<value><string>AccessDenied</string></value>');
  });

  test('the fault string is escaped and stripped', () => {
    const xml = dumpsXmlrpcResponse({ faultCode: 1, faultString: '<bad>\x02' });
    expect(xml).toContain('<value><string>&lt;bad&gt;</string></value>');
  });
});
