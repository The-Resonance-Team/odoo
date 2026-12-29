// Public entry point: pure ports of Odoo 20 rpc behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// controllers, request objects, cursors, sessions and ORM calls stay with the
// caller; docs/diff/rpc.md maps every method to ported, gap or out of scope.

export { CONTROL_CHARACTER_CODES, stripControlCharacters } from './lib/control-characters';

export { RPC_DEPRECATION_NOTICE, rpcDeprecationNotice } from './lib/deprecation';

export { VERSION_ROUTES, versionPayload } from './lib/version';
export type { VersionInfo, VersionPayload } from './lib/version';

export {
  RPC_FAULT_CODES,
  xmlrpcFaultForExceptionInt,
  xmlrpcFaultForExceptionString,
} from './lib/xmlrpc-faults';
export type { RpcExceptionInfo, XmlrpcFault } from './lib/xmlrpc-faults';

export { XmlrpcMarshalError, marshalXmlrpcValue } from './lib/xmlrpc-values';
export type { XmlrpcInput, XmlrpcValue } from './lib/xmlrpc-values';

export {
  dumpXmlrpcFault,
  dumpXmlrpcParams,
  dumpXmlrpcValue,
  dumpsXmlrpcResponse,
} from './lib/xmlrpc-dumps';

export {
  JSON2_NOT_FOUND_MESSAGE,
  json2ParameterDefaults,
  json2RpcReadonly,
  planJson2Call,
} from './lib/json2';
export type {
  Json2CallDecision,
  Json2CallInput,
  Json2CallRejected,
  Json2MethodLookup,
  Json2MethodState,
  Json2ReadonlyInput,
} from './lib/json2';
