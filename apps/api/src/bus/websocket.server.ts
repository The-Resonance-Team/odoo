// The websocket endpoint of the API: RFC 6455 handshakes on the node:http
// upgrade event, then one WebSocketConnection per accepted client.

import { STATUS_CODES } from 'node:http';

import { WebSocketConnection } from './websocket.connection';
import { handshakeAccept } from './websocket.protocol';

import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';

export interface WebSocketUpgradeServerOptions {
  readonly server: HttpServer;
  /** Path of the endpoint, e.g. /websocket. Other upgrade requests are refused. */
  readonly path: string;
  readonly onConnection: (connection: WebSocketConnection) => void;
}

interface HandshakeProblem {
  readonly status: number;
  readonly message: string;
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function requestPath(request: IncomingMessage): string {
  return new URL(request.url ?? '/', 'http://localhost').pathname;
}

function handshakeProblem(request: IncomingMessage): HandshakeProblem | null {
  if (request.method !== 'GET') {
    return { status: 405, message: 'The websocket endpoint only accepts GET' };
  }
  if (firstHeader(request.headers.upgrade)?.toLowerCase() !== 'websocket') {
    return { status: 400, message: 'Invalid Upgrade header' };
  }
  const connection = firstHeader(request.headers.connection)?.toLowerCase() ?? '';
  if (!connection.includes('upgrade')) {
    return { status: 400, message: 'Invalid Connection header' };
  }
  if (firstHeader(request.headers['sec-websocket-version']) !== '13') {
    return { status: 426, message: 'Unsupported websocket version' };
  }
  const key = firstHeader(request.headers['sec-websocket-key']);
  if (!key || Buffer.from(key, 'base64').length !== 16) {
    return { status: 400, message: 'Invalid Sec-WebSocket-Key' };
  }
  return null;
}

function rejectUpgrade(socket: Duplex, { status, message }: HandshakeProblem): void {
  const body = `${message}\n`;
  const lines = [
    `HTTP/1.1 ${status} ${STATUS_CODES[status] ?? 'Error'}`,
    'Content-Type: text/plain; charset=utf-8',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'Connection: close',
  ];
  if (status === 426) lines.push('Sec-WebSocket-Version: 13');
  socket.write(`${lines.join('\r\n')}\r\n\r\n${body}`);
  socket.end();
}

export class WebSocketUpgradeServer {
  private readonly options: WebSocketUpgradeServerOptions;
  private readonly connections = new Set<WebSocketConnection>();

  constructor(options: WebSocketUpgradeServerOptions) {
    this.options = options;
  }

  attach(): void {
    this.options.server.on('upgrade', this.handleUpgrade);
  }

  close(): void {
    this.options.server.off('upgrade', this.handleUpgrade);
    for (const connection of this.connections) {
      connection.close(1001, 'Server shutting down');
    }
    this.connections.clear();
  }

  private readonly handleUpgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    if (requestPath(request) !== this.options.path) {
      socket.destroy();
      return;
    }
    const problem = handshakeProblem(request);
    if (problem) {
      rejectUpgrade(socket, problem);
      return;
    }
    const key = firstHeader(request.headers['sec-websocket-key']) ?? '';
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${handshakeAccept(key)}\r\n\r\n`,
    );
    const connection = new WebSocketConnection(socket, request);
    this.connections.add(connection);
    socket.once('close', () => this.connections.delete(connection));
    this.options.onConnection(connection);
    if (head.length > 0) connection.receive(head);
  };
}
