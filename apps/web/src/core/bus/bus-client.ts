// The bus client of the rewrite: Odoo's websocket protocol over the API's
// /websocket endpoint.
//
// Odoo 20's client (odoo-old/addons/bus/static/src) is a SharedWorker that
// batches channel subscriptions across tabs. The rewrite keeps the public
// surface the web client uses (addChannel, deleteChannel, subscribe,
// unsubscribe, send, start, stop) but owns one socket per page: there is no
// worker to start and no cross-tab election.

export interface BusMessage {
  readonly type: string;
  readonly payload: unknown;
}

export interface BusNotification {
  readonly id: number;
  readonly message: BusMessage;
}

export interface NotificationInfo {
  readonly id: number;
}

export type NotificationCallback = (payload: unknown, info: NotificationInfo) => void;

export interface BusClientOptions {
  /** ws:// or wss:// URL of the API's /websocket endpoint. */
  readonly url: string;
  /** The WebSocket constructor; tests pass a fake. */
  readonly WebSocket?: typeof WebSocket;
  /** First reconnect delay; doubles up to maxReconnectDelayMs. */
  readonly reconnectDelayMs?: number;
  readonly maxReconnectDelayMs?: number;
}

/** ws(s)://<origin>/websocket from an http(s) API base. */
export function websocketUrl(
  base: string | URL = globalThis.location?.origin ?? 'http://localhost',
): string {
  const url = new URL('/websocket', base);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

interface BusEvent {
  event_name: string;
  data?: unknown;
}

const OPEN = 1;

export class BusClient {
  private readonly url: string;
  private readonly WebSocketImpl: typeof WebSocket;
  private readonly reconnectDelayMs: number;
  private readonly maxReconnectDelayMs: number;
  private readonly channels = new Set<string>();
  private readonly handlers = new Map<string, Set<NotificationCallback>>();
  /** Delivered ids, Odoo's seenNotificationIds: catch-up and live dispatch can overlap. */
  private readonly seen = new Set<number>();
  private readonly pending: BusEvent[] = [];
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelay: number;
  private lastNotificationId: number | null = null;
  private hasSubscribed = false;
  private active = false;

  constructor(options: BusClientOptions) {
    this.url = options.url;
    this.WebSocketImpl = options.WebSocket ?? WebSocket;
    this.reconnectDelayMs = options.reconnectDelayMs ?? 1000;
    this.maxReconnectDelayMs = options.maxReconnectDelayMs ?? 120_000;
    this.reconnectDelay = this.reconnectDelayMs;
  }

  /** Whether the bus was started and should keep its connection open. */
  get isActive(): boolean {
    return this.active;
  }

  /** Odoo's bus_service.addChannel(): subscribe to one channel. */
  addChannel(channel: string): void {
    if (this.channels.has(channel)) return;
    this.channels.add(channel);
    this.start();
    this.sendSubscription();
  }

  /** Odoo's bus_service.deleteChannel(): resubscribe without it. */
  deleteChannel(channel: string): void {
    if (!this.channels.delete(channel)) return;
    this.sendSubscription();
  }

  /** Resends the subscription even when the channel set did not change. */
  forceUpdateChannels(): void {
    this.sendSubscription(true);
  }

  /** Odoo's bus_service.subscribe(): returns the unsubscribe function. */
  subscribe(type: string, callback: NotificationCallback): () => void {
    const callbacks = this.handlers.get(type) ?? new Set<NotificationCallback>();
    callbacks.add(callback);
    this.handlers.set(type, callbacks);
    return () => this.unsubscribe(type, callback);
  }

  unsubscribe(type: string, callback: NotificationCallback): void {
    const callbacks = this.handlers.get(type);
    if (!callbacks) return;
    callbacks.delete(callback);
    if (callbacks.size === 0) this.handlers.delete(type);
  }

  /** Odoo's bus_service.send(): one {event_name, data} message to the server. */
  send(eventName: string, data?: unknown): void {
    this.start();
    this.sendEvent({ event_name: eventName, data });
  }

  start(): void {
    this.active = true;
    this.connect();
  }

  stop(): void {
    this.active = false;
    this.clearReconnect();
    const socket = this.socket;
    this.socket = null;
    this.hasSubscribed = false;
    socket?.close(1000);
  }

  private connect(): void {
    if (!this.active || this.socket) return;
    const socket = new this.WebSocketImpl(this.url);
    this.socket = socket;
    socket.addEventListener('open', () => {
      if (this.socket !== socket) return;
      this.reconnectDelay = this.reconnectDelayMs;
      this.sendSubscription(true);
      this.flushPending();
    });
    socket.addEventListener('message', (event: MessageEvent) => this.handleMessage(event.data));
    socket.addEventListener('close', () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.hasSubscribed = false;
      this.scheduleReconnect();
    });
  }

  private scheduleReconnect(): void {
    if (!this.active || this.reconnectTimer) return;
    const delay = this.reconnectDelay;
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelayMs);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer === null) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private sendSubscription(force = false): void {
    if (!force && this.channels.size === 0 && !this.hasSubscribed) return;
    const checkOutdated = this.lastNotificationId !== null && !this.hasSubscribed;
    this.hasSubscribed = true;
    this.sendEvent({
      event_name: 'subscribe',
      data: {
        channels: [...this.channels].sort(),
        last: this.lastNotificationId,
        check_outdated: checkOutdated,
      },
    });
  }

  private sendEvent(event: BusEvent): void {
    // A subscription is a full snapshot: an older queued one is obsolete.
    if (event.event_name === 'subscribe') {
      const stale = this.pending.findIndex((queued) => queued.event_name === 'subscribe');
      if (stale !== -1) this.pending.splice(stale, 1);
    }
    if (this.socket?.readyState === OPEN) {
      this.socket.send(JSON.stringify(event));
      return;
    }
    this.pending.push(event);
  }

  private flushPending(): void {
    const socket = this.socket;
    if (!socket || socket.readyState !== OPEN) return;
    for (const event of this.pending.splice(0)) socket.send(JSON.stringify(event));
  }

  private handleMessage(data: unknown): void {
    if (typeof data !== 'string') return; // binary ping/pong
    let payload: unknown;
    try {
      payload = JSON.parse(data);
    } catch {
      return;
    }
    if (!Array.isArray(payload)) return;
    for (const item of payload) this.dispatch(item);
  }

  private dispatch(item: unknown): void {
    if (typeof item !== 'object' || item === null) return;
    const record = item as Record<string, unknown>;
    if (record.internal === true) {
      if (record.type === 'bus/last_id_reset' && typeof record.payload === 'number') {
        this.lastNotificationId = record.payload;
        for (const seen of this.seen) if (seen > record.payload) this.seen.delete(seen);
      }
      return;
    }
    const id = record.id;
    const message = record.message;
    if (typeof id !== 'number' || typeof message !== 'object' || message === null) return;
    const { type, payload } = message as Record<string, unknown>;
    if (typeof type !== 'string' || !this.markSeen(id)) return;
    this.lastNotificationId = Math.max(this.lastNotificationId ?? 0, id);
    for (const callback of this.handlers.get(type) ?? []) callback(payload, { id });
  }

  /** Odoo's BoundedSet: at most 10 000 ids, oldest evicted first. */
  private markSeen(id: number): boolean {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    if (this.seen.size > 10_000) {
      const oldest = this.seen.values().next().value;
      if (oldest !== undefined) this.seen.delete(oldest);
    }
    return true;
  }
}
