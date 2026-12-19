// imbus NOTIFY payload planning.
// Source: odoo-old/addons/bus/models/bus.py (pinned 67611077d3ee):
// - get_notify_payload_max_length :21-28
// - get_notify_payloads :51-68
import type { ChannelKey } from './channel';
import { jsonDump, utf8ByteLength } from './json';

/** The default of get_notify_payload_max_length (bus.py:21). */
export const DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH = 8000;

/**
 * get_notify_payload_max_length (bus.py:21-28): ODOO_NOTIFY_PAYLOAD_MAX_LENGTH
 * as an integer, or the default when it is unset or not an integer. Python
 * int() also accepts surrounding whitespace and a sign; those forms are
 * accepted here too. Python's underscore separators and unicode digits are
 * not.
 */
export function parseNotifyPayloadMaxLength(
  raw: string | undefined,
  defaultLength = DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH,
): number {
  if (raw === undefined) return defaultLength;
  const trimmed = raw.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return defaultLength;
  return Number(trimmed);
}

/**
 * get_notify_payloads (bus.py:51-68): the JSON payloads for NOTIFY imbus.
 * An empty list has no payload; a payload shorter than the maximum, or one
 * holding a single channel, is kept whole; anything else is split in half
 * recursively (math.ceil pivot). A single channel is never split, so it may
 * exceed the maximum. The length check is strictly `<`, in UTF-8 bytes.
 */
export function getNotifyPayloads(
  channels: readonly ChannelKey[],
  maxLength = DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH,
): string[] {
  if (channels.length === 0) return [];
  const payload = jsonDump(channels);
  if (channels.length === 1 || utf8ByteLength(payload) < maxLength) return [payload];
  const pivot = Math.ceil(channels.length / 2);
  return [
    ...getNotifyPayloads(channels.slice(0, pivot), maxLength),
    ...getNotifyPayloads(channels.slice(pivot), maxLength),
  ];
}
