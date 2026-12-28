// Longpolling/websocket event session decisions.
// Source: odoo-old/addons/iot_drivers/event_manager.py (pinned 67611077d3ee):
// - EventManager._delete_expired_sessions :15-24
// - EventManager.add_request :26-47
// - EventManager.device_changed :49-90

export interface ListenerRequest {
  readonly session_id: string;
  readonly devices: readonly string[];
}

export interface SessionState<TEvent = unknown> {
  readonly session_id: string;
  readonly devices: readonly string[];
  readonly result: TEvent | Record<string, never>;
  readonly time_request: number;
}

export interface EventPayload {
  readonly device_identifier: string;
  readonly time: number;
  readonly [key: string]: unknown;
}

/**
 * Drop sessions that have not been requested within ttl seconds.
 * Mirrors _delete_expired_sessions (default ttl 70s).
 */
export function pruneExpiredSessions<T>(
  sessions: Readonly<Record<string, SessionState<T>>>,
  now: number,
  ttl = 70,
): Record<string, SessionState<T>> {
  const out: Record<string, SessionState<T>> = {};
  for (const [id, session] of Object.entries(sessions)) {
    if (session.time_request + ttl > now) out[id] = session;
  }
  return out;
}

export interface AddRequestResult<T> {
  readonly sessions: Record<string, SessionState<T>>;
  readonly session: SessionState<T>;
  /** Session id that must be signaled before replacement, if any. */
  readonly replacedSessionId: string | null;
}

/**
 * Register/replace a listener session.
 * Mirrors add_request: expire stale sessions, signal previous session for the
 * same id, store the new session.
 */
export function addListenerSession<T>(
  sessions: Readonly<Record<string, SessionState<T>>>,
  listener: ListenerRequest,
  now: number,
  ttl = 70,
): AddRequestResult<T> {
  const pruned = pruneExpiredSessions(sessions, now, ttl);
  const previous = pruned[listener.session_id];
  const session: SessionState<T> = {
    session_id: listener.session_id,
    devices: [...listener.devices],
    result: {},
    time_request: now,
  };
  return {
    sessions: { ...pruned, [listener.session_id]: session },
    session,
    replacedSessionId: previous ? previous.session_id : null,
  };
}

export interface DeviceChangedInput<T extends Record<string, unknown> = Record<string, unknown>> {
  readonly device: {
    readonly device_identifier: string;
    readonly device_type: string;
    readonly data: Readonly<Record<string, unknown>>;
  };
  readonly requestData?: Readonly<Record<string, unknown>>;
  readonly providedData?: Readonly<Record<string, unknown>>;
  readonly now: number;
  readonly iotBoxIdentifier: string;
}

export interface SessionMatch<T> {
  readonly session_id: string;
  readonly result: EventPayload & T;
}

export interface DeviceChangedPlan<T = Record<string, unknown>> {
  readonly event: EventPayload;
  readonly controllerPayload: EventPayload & { readonly iot_box_identifier: string };
  readonly matchedSessions: readonly string[];
  readonly sessionResults: Readonly<Record<string, EventPayload | T>>;
}

/**
 * Build the event payload and session notifications for a device change.
 * Mirrors device_changed: request data is used when explicit data is absent,
 * the event is appended for longpolling, and every waiting session subscribed
 * to the device identifier or type receives the result (type subscriptions see
 * the device_identifier rewritten to the device type).
 */
export function planDeviceChanged(
  sessions: Readonly<Record<string, SessionState<EventPayload | Record<string, never>>>>,
  input: DeviceChangedInput,
): DeviceChangedPlan {
  const data = input.providedData ?? input.requestData ?? {};
  const baseEvent: EventPayload = {
    ...input.device.data,
    device_identifier: input.device.device_identifier,
    time: input.now,
    ...data,
  };

  const sessionResults: Record<string, EventPayload> = {};
  const matchedSessions: string[] = [];
  for (const [sessionId, session] of Object.entries(sessions)) {
    const matches =
      session.devices.some(
        (d) => d === input.device.device_identifier || d === input.device.device_type,
      ) && Object.keys(session.result).length === 0;
    if (!matches) continue;
    const eventForSession = session.devices.includes(input.device.device_type)
      ? { ...baseEvent, device_identifier: input.device.device_type }
      : { ...baseEvent };
    sessionResults[sessionId] = eventForSession;
    matchedSessions.push(sessionId);
  }

  return {
    event: baseEvent,
    controllerPayload: { ...baseEvent, iot_box_identifier: input.iotBoxIdentifier },
    matchedSessions,
    sessionResults,
  };
}

export function popExpiredEvents<T extends { readonly time: number }>(
  events: readonly T[],
  oldestTime: number,
): { readonly kept: readonly T[]; readonly removedCount: number } {
  let removedCount = 0;
  while (removedCount < events.length && events[removedCount].time < oldestTime) {
    removedCount += 1;
  }
  return { kept: events.slice(removedCount), removedCount };
}
