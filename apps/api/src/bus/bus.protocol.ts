// The JSON events of the bus websocket protocol (odoo-old/addons/bus:
// websocket_worker.js sends {event_name, data}; ir_websocket.py serves them).

export interface BusEvent {
  readonly eventName: string;
  readonly data: unknown;
}

export interface SubscribeEvent {
  readonly channels: string[];
  readonly last: number | null;
  readonly checkOutdated: boolean;
}

export interface SendEvent {
  readonly channel: string;
  readonly type: string;
  readonly payload: unknown;
}

/** {event_name, data} from one websocket text message, or null when malformed. */
export function parseBusEvent(text: string): BusEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.event_name !== 'string') return null;
  return { eventName: record.event_name, data: record.data };
}

/** The subscribe payload: string channels, last known id, check_outdated. */
export function parseSubscribeEvent(data: unknown): SubscribeEvent | null {
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  const channels = record.channels;
  if (!Array.isArray(channels) || !channels.every((channel) => typeof channel === 'string')) {
    return null;
  }
  const last =
    typeof record.last === 'number' && Number.isInteger(record.last) && record.last >= 0
      ? record.last
      : null;
  return { channels, last, checkOutdated: record.check_outdated === true };
}

/**
 * The rewrite's demonstration event: publish to a channel. Odoo leaves client
 * events to addon handlers (ir.websocket._serve_ir_websocket); this slice has
 * no addon bus handlers yet, so a `send` event proves subscription and
 * dispatch end to end.
 */
export function parseSendEvent(data: unknown): SendEvent | null {
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  if (typeof record.channel !== 'string' || typeof record.type !== 'string') return null;
  return { channel: record.channel, type: record.type, payload: record.payload };
}
