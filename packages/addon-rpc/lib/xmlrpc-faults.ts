// Port of the XML-RPC exception-to-fault mapping.
// Source: odoo-old/addons/rpc/controllers/xmlrpc.py (pinned 67611077d3ee)
//   fault code constants           :21-29
//   xmlrpc_handle_exception_int    :35-49
//   xmlrpc_handle_exception_string :52-69
//
// The exception object is not a plain value, so the caller adapts it to this
// module's data: its MRO class names and its text. Python's isinstance also
// matches subclasses, so the decision reads the whole MRO, not just the class
// name (AccessDenied and MissingError are UserError subclasses).

/** XML-RPC fault codes; they are also defined client-side and must stay in sync. */
export const RPC_FAULT_CODES = {
  /** 1: indistinguishable from an application error. */
  clientError: 1,
  applicationError: 1,
  warning: 2,
  accessDenied: 3,
  accessError: 4,
} as const;

export interface XmlrpcFault {
  readonly faultCode: number | string;
  readonly faultString: string;
}

/** An exception as plain data, mirroring what the Python handlers read from it. */
export interface RpcExceptionInfo {
  /** `type(error).__mro__` class names, most specific first. */
  readonly mro: readonly string[];
  /** `str(error)`. */
  readonly message: string;
  /** `traceback.format_exception(*sys.exc_info())`, for the generic branch. */
  readonly formattedTraceback?: string;
  /**
   * `odoo.tools.exception_to_unicode(error)`, for the string handler's generic
   * branch. Defaults to `message`.
   */
  readonly unicodeMessage?: string;
}

function isInstanceOf(error: RpcExceptionInfo, className: string): boolean {
  return error.mro.includes(className);
}

/**
 * `xmlrpc_handle_exception_int` (/xmlrpc/2): a numeric fault code per exception
 * family, and the full traceback for anything unexpected.
 */
export function xmlrpcFaultForExceptionInt(error: RpcExceptionInfo): XmlrpcFault {
  if (isInstanceOf(error, 'RedirectWarning')) {
    return { faultCode: RPC_FAULT_CODES.warning, faultString: error.message };
  }
  if (isInstanceOf(error, 'AccessError')) {
    return { faultCode: RPC_FAULT_CODES.accessError, faultString: error.message };
  }
  if (isInstanceOf(error, 'AccessDenied')) {
    return { faultCode: RPC_FAULT_CODES.accessDenied, faultString: error.message };
  }
  if (isInstanceOf(error, 'UserError')) {
    return { faultCode: RPC_FAULT_CODES.warning, faultString: error.message };
  }
  return {
    faultCode: RPC_FAULT_CODES.applicationError,
    faultString: error.formattedTraceback ?? '',
  };
}

/**
 * `xmlrpc_handle_exception_string` (/xmlrpc): the historical, non-compliant
 * shape where the fault code is a string and the fault string is usually empty.
 */
export function xmlrpcFaultForExceptionString(error: RpcExceptionInfo): XmlrpcFault {
  if (isInstanceOf(error, 'RedirectWarning')) {
    return { faultCode: `warning -- Warning\n\n${error.message}`, faultString: '' };
  }
  if (isInstanceOf(error, 'MissingError')) {
    return { faultCode: `warning -- MissingError\n\n${error.message}`, faultString: '' };
  }
  if (isInstanceOf(error, 'AccessError')) {
    return { faultCode: `warning -- AccessError\n\n${error.message}`, faultString: '' };
  }
  if (isInstanceOf(error, 'AccessDenied')) {
    return { faultCode: 'AccessDenied', faultString: error.message };
  }
  if (isInstanceOf(error, 'UserError')) {
    return { faultCode: `warning -- UserError\n\n${error.message}`, faultString: '' };
  }
  return {
    faultCode: error.unicodeMessage ?? error.message,
    faultString: error.formattedTraceback ?? '',
  };
}
