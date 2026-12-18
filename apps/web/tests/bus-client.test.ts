import { describe, expect, test } from 'bun:test';

import { BusClient, websocketUrl, type BusClientOptions } from '../src/core/bus/bus-client';

type Listener = (event: unknown) => void;

/** The WebSocket surface BusClient uses, with manual event triggers. */
class FakeWebSocket {
  static readonly instances: FakeWebSocket[] = [];
  static reset(): void {
    FakeWebSocket.instances.length = 0;
  }

  readonly url: string;
  readyState = 0;
  readonly sent: string[] = [];
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    const listeners = this.listeners.get(type) ?? new Set<Listener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code = 1000): void {
    this.readyState = 3;
    this.emit('close', { code });
  }

  open(): void {
    this.readyState = 1;
    this.emit('open', {});
  }

  message(data: string): void {
    this.emit('message', { data });
  }

  private emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

function client(options: Partial<BusClientOptions> = {}): BusClient {
  return new BusClient({
    url: 'ws://api.test/websocket',
    WebSocket: FakeWebSocket as unknown as typeof WebSocket,
    reconnectDelayMs: 1,
    ...options,
  });
}

function latest(): FakeWebSocket {
  const socket = FakeWebSocket.instances.at(-1);
  if (!socket) throw new Error('no websocket was opened');
  return socket;
}

function events(socket: FakeWebSocket): Array<Record<string, unknown>> {
  return socket.sent.map((data) => JSON.parse(data));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('websocketUrl', () => {
  test('maps the API base to ws(s)://host/websocket', () => {
    expect(websocketUrl('http://api.test:3000')).toBe('ws://api.test:3000/websocket');
    expect(websocketUrl('https://api.test')).toBe('wss://api.test/websocket');
  });
});

describe('BusClient', () => {
  test('addChannel connects and sends one subscribe on open', () => {
    FakeWebSocket.reset();
    const bus = client();
    bus.addChannel('beta');
    bus.addChannel('alpha');
    const socket = latest();
    expect(socket.url).toBe('ws://api.test/websocket');
    expect(socket.sent).toEqual([]);

    socket.open();
    expect(events(socket)).toEqual([
      {
        event_name: 'subscribe',
        data: { channels: ['alpha', 'beta'], last: null, check_outdated: false },
      },
    ]);
  });

  test('dispatches notifications by type', () => {
    FakeWebSocket.reset();
    const bus = client();
    const seen: Array<[unknown, unknown]> = [];
    const other: unknown[] = [];
    bus.subscribe('mail/new', (payload, info) => seen.push([payload, info]));
    bus.subscribe('other', (payload) => other.push(payload));
    bus.addChannel('alpha');
    latest().open();

    const notification = JSON.stringify([
      { id: 5, message: { type: 'mail/new', payload: { id: 1 } } },
    ]);
    latest().message(notification);
    latest().message(notification);
    expect(seen).toEqual([[{ id: 1 }, { id: 5 }]]);
    expect(other).toEqual([]);
  });

  test('deleteChannel resubscribes without it', () => {
    FakeWebSocket.reset();
    const bus = client();
    bus.addChannel('alpha');
    bus.addChannel('beta');
    const socket = latest();
    socket.open();
    bus.deleteChannel('beta');
    expect(events(socket).at(-1)).toEqual({
      event_name: 'subscribe',
      data: { channels: ['alpha'], last: null, check_outdated: false },
    });
  });

  test('the subscribe return value unsubscribes the handler', () => {
    FakeWebSocket.reset();
    const bus = client();
    const seen: unknown[] = [];
    const unsubscribe = bus.subscribe('mail/new', (payload) => seen.push(payload));
    bus.addChannel('alpha');
    latest().open();
    latest().message(JSON.stringify([{ id: 1, message: { type: 'mail/new', payload: 1 } }]));
    unsubscribe();
    latest().message(JSON.stringify([{ id: 2, message: { type: 'mail/new', payload: 2 } }]));
    expect(seen).toEqual([1]);
  });

  test('reconnects with the last id and check_outdated, and applies last_id_reset', async () => {
    FakeWebSocket.reset();
    const bus = client();
    bus.addChannel('alpha');
    const first = latest();
    first.open();
    first.message(JSON.stringify([{ id: 7, message: { type: 'mail/new', payload: 1 } }]));
    first.close();
    await sleep(10);

    const second = latest();
    expect(second).not.toBe(first);
    second.open();
    expect(events(second).at(-1)).toEqual({
      event_name: 'subscribe',
      data: { channels: ['alpha'], last: 7, check_outdated: true },
    });

    second.message(JSON.stringify([{ internal: true, type: 'bus/last_id_reset', payload: 3 }]));
    bus.forceUpdateChannels();
    expect(events(second).at(-1)).toEqual({
      event_name: 'subscribe',
      data: { channels: ['alpha'], last: 3, check_outdated: false },
    });
  });

  test('stop closes the socket and stops reconnecting', async () => {
    FakeWebSocket.reset();
    const bus = client();
    bus.addChannel('alpha');
    const socket = latest();
    socket.open();
    bus.stop();
    expect(socket.readyState).toBe(3);
    await sleep(10);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  test('malformed server messages are ignored', () => {
    FakeWebSocket.reset();
    const bus = client();
    bus.addChannel('alpha');
    const socket = latest();
    socket.open();
    expect(() => {
      socket.message('not json');
      socket.message(JSON.stringify({ id: 1 }));
      socket.message(JSON.stringify([{ id: 'x', message: { type: 'mail/new' } }]));
    }).not.toThrow();
  });
});
