// Port of the XML response serialization in the XML-RPC controller.
// Source: odoo-old/addons/rpc/controllers/xmlrpc.py (pinned 67611077d3ee)
//   dumps :115-122
// plus the xmlrpc.client.Marshaller dump methods OdooMarshaller inherits
// (dump_long, dump_boolean, dump_double, dump_unicode, dump_array, dump_struct,
// dump_fault) and its escape helper.

import type { XmlrpcFault } from './xmlrpc-faults';
import { type XmlrpcInput, type XmlrpcValue, marshalXmlrpcValue } from './xmlrpc-values';

/** `xmlrpc.client.escape`: &, < and > are escaped, in that order. */
function escapeXmlText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** Python's `repr(float)` always shows a decimal point (1.0, not 1). */
function formatDouble(value: number): string {
  const text = String(value);
  return text.includes('.') || text.includes('e') ? text : `${text}.0`;
}

/** One XML-RPC value, in the exact layout of xmlrpc.client.Marshaller. */
export function dumpXmlrpcValue(value: XmlrpcValue): string {
  switch (value.type) {
    case 'int':
      return `<value><int>${String(value.value)}</int></value>\n`;
    case 'double':
      return `<value><double>${formatDouble(value.value)}</double></value>\n`;
    case 'boolean':
      return `<value><boolean>${value.value ? '1' : '0'}</boolean></value>\n`;
    case 'string':
      return `<value><string>${escapeXmlText(value.value)}</string></value>\n`;
    case 'array': {
      const items = value.value.map(dumpXmlrpcValue).join('');
      return `<value><array><data>\n${items}</data></array></value>\n`;
    }
    case 'struct': {
      const members = value.value
        .map(
          ([name, member]) =>
            `<member>\n<name>${escapeXmlText(name)}</name>\n${dumpXmlrpcValue(member)}</member>\n`,
        )
        .join('');
      return `<value><struct>\n${members}</struct></value>\n`;
    }
  }
}

/** The `<params>` block of a successful response. */
export function dumpXmlrpcParams(params: readonly XmlrpcValue[]): string {
  const body = params.map((param) => `<param>\n${dumpXmlrpcValue(param)}</param>\n`).join('');
  return `<params>\n${body}</params>\n`;
}

/** The `<fault>` block: a struct with faultCode and faultString, as dump_fault. */
export function dumpXmlrpcFault(fault: XmlrpcFault): string {
  const faultValue: XmlrpcValue = {
    type: 'struct',
    value: [
      [
        'faultCode',
        marshalXmlrpcValue(
          typeof fault.faultCode === 'number'
            ? { type: 'integer', value: fault.faultCode }
            : { type: 'string', value: fault.faultCode },
        ),
      ],
      ['faultString', marshalXmlrpcValue({ type: 'string', value: fault.faultString })],
    ],
  };
  return `<fault>\n${dumpXmlrpcValue(faultValue)}</fault>\n`;
}

/**
 * `dumps`: a full XML-RPC `methodResponse` for either a list of parameters or
 * a fault. Values are marshalled first, so `none` is rejected.
 */
export function dumpsXmlrpcResponse(params: readonly XmlrpcInput[] | XmlrpcFault): string {
  const response = isFault(params)
    ? dumpXmlrpcFault(params)
    : dumpXmlrpcParams(params.map(marshalXmlrpcValue));
  return `<?xml version="1.0"?>\n<methodResponse>\n${response}</methodResponse>\n`;
}

function isFault(value: readonly XmlrpcInput[] | XmlrpcFault): value is XmlrpcFault {
  return !Array.isArray(value);
}
