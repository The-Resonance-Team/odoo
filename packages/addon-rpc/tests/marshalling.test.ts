import { describe, expect, test } from 'bun:test';

import { XmlrpcMarshalError, type XmlrpcInput, marshalXmlrpcValue } from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/xmlrpc.py
//   OdooMarshaller.dump_frozen_dict :75-77, dump_bytes :79-83,
//   dump_datetime :85-88, dump_date :91-93, dump_lazy :95-97,
//   dump_unicode :99-101, dispatch additions :103-112.
// Odoo tests: addons/rpc/tests/test_xmlrpc.py
//   test_xmlrpc_datetime, test_xmlrpc_frozendict_marshalling,
//   test_xmlrpc_defaultdict_marshalling, test_xmlrpc_remove_control_characters.

function text(value: string): XmlrpcInput {
  return { type: 'string', value };
}

describe('marshalXmlrpcValue: strings', () => {
  test('strips XML control characters', () => {
    expect(marshalXmlrpcValue(text('a\x01b\tc'))).toEqual({ type: 'string', value: 'ab\tc' });
  });
});

describe('marshalXmlrpcValue: bytes', () => {
  test('decodes to text instead of base64', () => {
    // dump_bytes: historically Odoo sends binary as text, not xmlrpc Binary.
    expect(marshalXmlrpcValue({ type: 'bytes', value: new TextEncoder().encode('hé') })).toEqual({
      type: 'string',
      value: 'hé',
    });
  });

  test('strips control characters after decoding', () => {
    expect(
      marshalXmlrpcValue({ type: 'bytes', value: new TextEncoder().encode('a\x02b') }),
    ).toEqual({ type: 'string', value: 'ab' });
  });
});

describe('marshalXmlrpcValue: dates', () => {
  test('a datetime becomes a seconds-precision string', () => {
    // test_xmlrpc_datetime asserts now.isoformat(" ", "seconds").
    const now = new Date(Date.UTC(2026, 11, 24, 13, 5, 9, 500));
    expect(marshalXmlrpcValue({ type: 'datetime', value: now })).toEqual({
      type: 'string',
      value: '2026-12-24 13:05:09',
    });
  });

  test('a date becomes a date string', () => {
    expect(marshalXmlrpcValue({ type: 'date', value: new Date(Date.UTC(2026, 11, 24)) })).toEqual({
      type: 'string',
      value: '2026-12-24',
    });
  });
});

describe('marshalXmlrpcValue: mappings', () => {
  test('a frozen mapping is a struct', () => {
    // test_xmlrpc_frozendict_marshalling: a frozendict context marshals as a dict.
    expect(marshalXmlrpcValue({ type: 'frozen-mapping', value: { lang: text('en_US') } })).toEqual({
      type: 'struct',
      value: [['lang', { type: 'string', value: 'en_US' }]],
    });
  });

  test('a defaultdict is a struct', () => {
    // test_xmlrpc_defaultdict_marshalling: an empty defaultdict(int) reads as {}.
    expect(marshalXmlrpcValue({ type: 'default-dict', value: {} })).toEqual({
      type: 'struct',
      value: [],
    });
  });

  test('a plain struct keeps its keys', () => {
    expect(marshalXmlrpcValue({ type: 'struct', value: { a: text('x'), b: text('y') } })).toEqual({
      type: 'struct',
      value: [
        ['a', { type: 'string', value: 'x' }],
        ['b', { type: 'string', value: 'y' }],
      ],
    });
  });
});

describe('marshalXmlrpcValue: special dispatch entries', () => {
  test('markup is marshalled as its string value', () => {
    expect(marshalXmlrpcValue({ type: 'markup', value: '<b>hi</b>' })).toEqual({
      type: 'string',
      value: '<b>hi</b>',
    });
  });

  test('a command is marshalled as an int', () => {
    // Command is an IntEnum: dispatch[Command] is dispatch[int].
    expect(marshalXmlrpcValue({ type: 'command', value: 6 })).toEqual({ type: 'int', value: 6 });
  });

  test('a domain is marshalled as a list', () => {
    expect(
      marshalXmlrpcValue({
        type: 'domain',
        value: [text('name'), text('='), text('admin')],
      }),
    ).toEqual({
      type: 'array',
      value: [
        { type: 'string', value: 'name' },
        { type: 'string', value: '=' },
        { type: 'string', value: 'admin' },
      ],
    });
  });

  test('a lazy value is dispatched on the type it wraps', () => {
    // dump_lazy looks up dispatch[type(value._value)], so the inner value is
    // marshalled, not merely unwrapped.
    expect(
      marshalXmlrpcValue({
        type: 'lazy',
        value: { type: 'datetime', value: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)) },
      }),
    ).toEqual({ type: 'string', value: '2026-01-02 03:04:05' });
  });

  test('a nested array and struct marshal recursively', () => {
    expect(
      marshalXmlrpcValue({
        type: 'array',
        value: [{ type: 'struct', value: { n: { type: 'integer', value: 1 } } }],
      }),
    ).toEqual({
      type: 'array',
      value: [{ type: 'struct', value: [['n', { type: 'int', value: 1 }]] }],
    });
  });
});

describe('marshalXmlrpcValue: scalars and none', () => {
  test('booleans, integers and doubles keep their type', () => {
    expect(marshalXmlrpcValue({ type: 'boolean', value: true })).toEqual({
      type: 'boolean',
      value: true,
    });
    expect(marshalXmlrpcValue({ type: 'integer', value: 42n })).toEqual({
      type: 'int',
      value: 42n,
    });
    expect(marshalXmlrpcValue({ type: 'double', value: 1.5 })).toEqual({
      type: 'double',
      value: 1.5,
    });
  });

  test('none cannot be marshalled with allow_none disabled', () => {
    expect(() => marshalXmlrpcValue({ type: 'none' })).toThrow(XmlrpcMarshalError);
    expect(() => marshalXmlrpcValue({ type: 'none' })).toThrow(
      'cannot marshal None unless allow_none is enabled',
    );
  });
});
