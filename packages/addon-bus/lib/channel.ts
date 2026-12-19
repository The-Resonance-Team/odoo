// Channel key normalization for the bus.
// Source: odoo-old/addons/bus/models/bus.py (pinned 67611077d3ee):
// - channel_with_db :41-48
// - the res.partner warning in _sendone :102-108
// and odoo-old/addons/bus/tools/misc.py:10-13 (tuplify).

/** A model record as Odoo hands it to the bus: a model name and its id. */
export interface ChannelRecord {
  readonly id: number;
  readonly model: string;
}

/** A normalized channel: the JSON array stored in bus_bus.channel. */
export type ChannelKey = readonly (string | number)[];

/**
 * Anything channel_with_db accepts: a string, a record, a (record,
 * subchannel) pair, or an already normalized key.
 */
export type ChannelInput =
  | ChannelKey
  | ChannelRecord
  | readonly [ChannelRecord, string | number]
  | string;

export function isChannelRecord(value: unknown): value is ChannelRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    'model' in value &&
    typeof (value as { model?: unknown }).model === 'string' &&
    'id' in value &&
    typeof (value as { id?: unknown }).id === 'number'
  );
}

function isRecordSubchannel(value: unknown): value is readonly [ChannelRecord, string | number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isChannelRecord(value[0]) &&
    (typeof value[1] === 'string' || typeof value[1] === 'number')
  );
}

/**
 * channel_with_db (bus.py:41-48): prefix a channel with the database name.
 * A string becomes [dbname, channel], a record [dbname, model, id], and a
 * (record, subchannel) pair [dbname, model, id, subchannel]; any other value
 * is returned unchanged. Odoo distinguishes a list from a tuple here (only a
 * tuple is normalized); JavaScript has one array type, so every array counts
 * as a tuple.
 */
export function channelWithDb(dbname: string, channel: ChannelInput): ChannelKey {
  if (isChannelRecord(channel)) return [dbname, channel.model, channel.id];
  if (isRecordSubchannel(channel)) return [dbname, channel[0].model, channel[0].id, channel[1]];
  if (typeof channel === 'string') return [dbname, channel];
  return channel;
}

/**
 * tuplify (tools/misc.py:10-13) as a hashable key: Odoo turns a JSON list into
 * a tuple so it can key dicts and OrderedSet. JavaScript arrays have no value
 * identity, so the compact JSON encoding is used as the Map/Set key - the
 * same key fetch_bus_notifications builds with json_dump(channel)
 * (tools/notifications.py:27).
 */
export function channelKey(channel: ChannelKey): string {
  return JSON.stringify(channel);
}

/**
 * tuplify(orjson.loads(channel)) (tools/notifications.py:54): decode a channel
 * stored in bus_bus.channel. Rows written by the bus always hold a JSON array
 * (json_dump of the normalized key, bus.py:131).
 */
export function parseChannel(channel: string): ChannelKey {
  const parsed: unknown = JSON.parse(channel);
  if (!Array.isArray(parsed)) {
    throw new TypeError(`bus channel is not a JSON array: ${channel}`);
  }
  return parsed as ChannelKey;
}

/**
 * The _sendone warning check (bus.py:103-108): Odoo deprecates sending on a
 * res.partner record, because partners only receive through dedicated users.
 * The check is tuple length 3 with "res.partner" in the middle; the warning
 * log itself is a side effect and is not ported.
 */
export function isDeprecatedPartnerChannel(channel: ChannelKey): boolean {
  return channel.length === 3 && channel[1] === 'res.partner';
}
