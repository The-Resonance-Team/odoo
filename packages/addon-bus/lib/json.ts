// Compact JSON for bus channels and notifications.
// Source: odoo-old/addons/bus/tools/notifications.py:10-11 (json_dump) and
// odoo-old/addons/bus/tools/orjson.py (dumps/loads).

const encoder = new TextEncoder();

/**
 * json_dump (tools/notifications.py:10-11): Python json.dumps with
 * separators (",", ":"). JSON.stringify already emits no separator spaces.
 * Odoo's json_default (datetime, recordset, ...) is not ported: values must
 * already be JSON, which the bus channel and message shapes are.
 */
export function jsonDump(value: unknown): string {
  const dumped = JSON.stringify(value);
  if (dumped === undefined) {
    throw new TypeError(`value is not JSON serializable: ${String(value)}`);
  }
  return dumped;
}

/** The byte length Python measures with len(payload.encode()) (bus.py:63). */
export function utf8ByteLength(value: string): number {
  return encoder.encode(value).length;
}
