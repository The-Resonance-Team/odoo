// Port of OdooMarshaller's value decisions.
// Source: odoo-old/addons/rpc/controllers/xmlrpc.py (pinned 67611077d3ee)
//   OdooMarshaller.dump_frozen_dict :75-77
//   dump_bytes                     :79-83
//   dump_datetime / dump_date      :85-93
//   dump_lazy                      :95-97
//   dump_unicode                   :99-101
//   dispatch additions             :103-112
//
// Odoo's marshaller dispatches on the exact Python type, and JS cannot tell
// those types apart (datetime vs date, Command vs int, Markup vs str,
// defaultdict vs dict, a lazy vs its value). The input is therefore a tagged
// union: one tag per exact type the dispatch table keys on. The output is the
// XML-RPC type tree that lib/xmlrpc-dumps.ts serializes.

import { stripControlCharacters } from './control-characters';

/** A value as the ORM hands it to the marshaller, tagged with its Python type. */
export type XmlrpcInput =
  | { readonly type: 'none' }
  | { readonly type: 'boolean'; readonly value: boolean }
  | { readonly type: 'integer'; readonly value: number | bigint }
  | { readonly type: 'double'; readonly value: number }
  | { readonly type: 'string'; readonly value: string }
  | { readonly type: 'bytes'; readonly value: Uint8Array }
  | { readonly type: 'datetime'; readonly value: Date }
  | { readonly type: 'date'; readonly value: Date }
  | { readonly type: 'array'; readonly value: readonly XmlrpcInput[] }
  | { readonly type: 'struct'; readonly value: Readonly<Record<string, XmlrpcInput>> }
  | { readonly type: 'frozen-mapping'; readonly value: Readonly<Record<string, XmlrpcInput>> }
  | { readonly type: 'default-dict'; readonly value: Readonly<Record<string, XmlrpcInput>> }
  | { readonly type: 'markup'; readonly value: string }
  | { readonly type: 'command'; readonly value: number }
  | { readonly type: 'domain'; readonly value: readonly XmlrpcInput[] }
  | { readonly type: 'lazy'; readonly value: XmlrpcInput };

/** The XML-RPC value tree Odoo's marshaller writes (only the types it emits). */
export type XmlrpcValue =
  | { readonly type: 'int'; readonly value: number | bigint }
  | { readonly type: 'double'; readonly value: number }
  | { readonly type: 'boolean'; readonly value: boolean }
  | { readonly type: 'string'; readonly value: string }
  | { readonly type: 'array'; readonly value: readonly XmlrpcValue[] }
  | { readonly type: 'struct'; readonly value: readonly (readonly [string, XmlrpcValue])[] };

/** A value the marshaller cannot represent; Odoo raises `TypeError` here. */
export class XmlrpcMarshalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XmlrpcMarshalError';
  }
}

/** `fields.Datetime.to_string`: 'YYYY-MM-DD HH:MM:SS' from the UTC wall clock. */
function formatNaiveDatetime(value: Date): string {
  const iso = value.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}

/** `fields.Date.to_string`: 'YYYY-MM-DD' from the UTC wall clock. */
function formatIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

function arrayValue(entries: readonly XmlrpcInput[]): XmlrpcValue {
  return { type: 'array', value: entries.map(marshalXmlrpcValue) };
}

function structValue(entries: Readonly<Record<string, XmlrpcInput>>): XmlrpcValue {
  return {
    type: 'struct',
    value: Object.entries(entries).map(([key, entry]) => [key, marshalXmlrpcValue(entry)] as const),
  };
}

/**
 * The `OdooMarshaller.dispatch` decision: map a tagged value to the XML-RPC
 * value its dumper would write. `none` is rejected because `dumps` builds the
 * marshaller with `allow_none=False`.
 */
export function marshalXmlrpcValue(input: XmlrpcInput): XmlrpcValue {
  switch (input.type) {
    case 'none':
      throw new XmlrpcMarshalError('cannot marshal None unless allow_none is enabled');
    case 'boolean':
      return { type: 'boolean', value: input.value };
    case 'integer':
      return { type: 'int', value: input.value };
    case 'double':
      return { type: 'double', value: input.value };
    case 'string':
      // dump_unicode: control characters are disallowed by XML 1.0.
      return { type: 'string', value: stripControlCharacters(input.value) };
    case 'bytes':
      // dump_bytes: historical behavior, decode the bytes and send text.
      return { type: 'string', value: stripControlCharacters(utf8Decoder.decode(input.value)) };
    case 'datetime':
      // dump_datetime: backwards-compatible string, not dateTime.iso8601.
      return { type: 'string', value: formatNaiveDatetime(input.value) };
    case 'date':
      return { type: 'string', value: formatIsoDate(input.value) };
    case 'array':
      return arrayValue(input.value);
    case 'struct':
    case 'frozen-mapping':
    case 'default-dict':
      // dump_frozen_dict casts to dict; defaultdict dispatches to dict.
      return structValue(input.value);
    case 'markup':
      // Markup dispatches to str(value).
      return { type: 'string', value: stripControlCharacters(input.value) };
    case 'command':
      // Command is an IntEnum and dispatches to int.
      return { type: 'int', value: input.value };
    case 'domain':
      // Domain dispatches to list(value).
      return arrayValue(input.value);
    case 'lazy':
      // dump_lazy dispatches on the wrapped value's exact type.
      return marshalXmlrpcValue(input.value);
  }
}
