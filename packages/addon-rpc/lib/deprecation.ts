// Port of the RPC deprecation notice shared by the deprecated endpoints.
// Source: odoo-old/addons/rpc/controllers/__init__.py:6-11, used at
// controllers/jsonrpc.py:15 and controllers/xmlrpc.py:146,161.

/**
 * The notice logged by every deprecated RPC endpoint. It is a template: `%s`
 * is the logger name (`--log-handler <logger>:ERROR` mutes it).
 */
export const RPC_DEPRECATION_NOTICE = `The /xmlrpc, /xmlrpc/2 and /jsonrpc endpoints are deprecated in Odoo 19 and scheduled for removal in Odoo 22. Please report the problem to the client making the request.
Mute this logger: --log-handler %s:ERROR
https://www.odoo.com/documentation/latest/developer/reference/external_api.html#migrating-from-xml-rpc-json-rpc`;

/** `RPC_DEPRECATION_NOTICE % loggerName`, the message Odoo interpolates when logging. */
export function rpcDeprecationNotice(loggerName: string): string {
  return RPC_DEPRECATION_NOTICE.replace('%s', loggerName);
}
