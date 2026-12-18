// One upgraded websocket: frame assembly and the connection lifecycle over
// the raw socket node:http handed to the upgrade event.

import {
  encodeCloseFrame,
  encodeFrame,
  encodePongFrame,
  encodeTextFrame,
  FrameReader,
  MAX_MESSAGE_SIZE,
  Opcode,
  WebSocketProtocolError,
} from './websocket.protocol';

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { Frame } from './websocket.protocol';

export interface WebSocketHandlers {
  readonly onMessage: (text: string) => void;
  readonly onClose?: () => void;
}

const CLOSE_NORMAL = 1000;
const CLOSE_INVALID_DATA = 1007;
const CLOSE_INTERNAL_ERROR = 1011;

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((length, part) => length + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function parseClosePayload(payload: Uint8Array): { code: number; reason: string } {
  if (payload.length < 2) return { code: CLOSE_NORMAL, reason: '' };
  const code = (payload[0] << 8) | payload[1];
  return { code, reason: new TextDecoder().decode(payload.subarray(2)) };
}

export class WebSocketConnection {
  readonly request: IncomingMessage;
  private readonly socket: Duplex;
  private readonly reader = new FrameReader();
  private readonly decoder = new TextDecoder('utf-8', { fatal: true });
  private handlers: WebSocketHandlers | null = null;
  private fragments: Uint8Array[] = [];
  private fragmentsLength = 0;
  private messageOpcode: number | null = null;
  private closeSent = false;
  private closeReceived = false;
  private finished = false;

  constructor(socket: Duplex, request: IncomingMessage) {
    this.socket = socket;
    this.request = request;
    socket.on('data', this.handleData);
    socket.on('end', this.finish);
    socket.on('close', this.finish);
    socket.on('error', this.finish);
  }

  setHandlers(handlers: WebSocketHandlers): void {
    this.handlers = handlers;
  }

  /** Sends one text message. */
  send(text: string): void {
    this.write(encodeTextFrame(text));
  }

  /** Starts the closing handshake, then ends the socket. */
  close(code = CLOSE_NORMAL, reason = ''): void {
    if (this.finished || this.closeSent) return;
    this.closeSent = true;
    this.write(encodeCloseFrame(code, reason));
    if (this.closeReceived) this.finish();
    else this.socket.end();
  }

  /** Feeds bytes read before the connection was handed over (the upgrade head). */
  receive(chunk: Uint8Array): void {
    this.process(chunk);
  }

  private readonly handleData = (chunk: Uint8Array): void => {
    this.process(chunk);
  };

  private process(chunk: Uint8Array): void {
    if (this.finished) return;
    try {
      for (const frame of this.reader.push(chunk)) this.handleFrame(frame);
    } catch (error) {
      this.fail(error);
    }
  }

  private handleFrame(frame: Frame): void {
    switch (frame.opcode) {
      case Opcode.Ping:
        this.write(encodePongFrame(frame.payload));
        return;
      case Opcode.Pong:
        return;
      case Opcode.Close:
        this.handleClose(frame.payload);
        return;
      case Opcode.Text:
      case Opcode.Binary:
        this.handleDataFrame(frame);
        return;
      case Opcode.Continuation:
        this.handleContinuation(frame);
        return;
      default:
        throw new WebSocketProtocolError(`Unsupported opcode ${frame.opcode}`);
    }
  }

  private handleDataFrame(frame: Frame): void {
    if (this.messageOpcode !== null) {
      throw new WebSocketProtocolError('Expected a continuation frame');
    }
    if (frame.fin) {
      this.deliver(frame.opcode, frame.payload);
      return;
    }
    this.messageOpcode = frame.opcode;
    this.fragments = [frame.payload];
    this.fragmentsLength = frame.payload.length;
  }

  private handleContinuation(frame: Frame): void {
    if (this.messageOpcode === null) {
      throw new WebSocketProtocolError('Unexpected continuation frame');
    }
    this.fragments.push(frame.payload);
    this.fragmentsLength += frame.payload.length;
    if (this.fragmentsLength > MAX_MESSAGE_SIZE) {
      throw new WebSocketProtocolError('Message too large', 1009);
    }
    if (frame.fin) {
      const payload = concat(this.fragments);
      const opcode = this.messageOpcode;
      this.resetMessage();
      this.deliver(opcode, payload);
    }
  }

  private deliver(opcode: number, payload: Uint8Array): void {
    if (opcode === Opcode.Binary) {
      // Odoo's worker ping/pong: the application-level [0x00] is echoed back.
      if (payload.length === 1 && payload[0] === 0) this.write(encodeFrame(Opcode.Binary, payload));
      return;
    }
    let text: string;
    try {
      text = this.decoder.decode(payload);
    } catch {
      throw new WebSocketProtocolError('Invalid UTF-8', CLOSE_INVALID_DATA);
    }
    this.handlers?.onMessage(text);
  }

  private handleClose(payload: Uint8Array): void {
    this.closeReceived = true;
    const { code, reason } = parseClosePayload(payload);
    if (!this.closeSent) {
      this.closeSent = true;
      this.write(encodeCloseFrame(code, reason));
    }
    this.socket.end();
    this.finish();
  }

  private resetMessage(): void {
    this.fragments = [];
    this.fragmentsLength = 0;
    this.messageOpcode = null;
  }

  private write(frame: Uint8Array): void {
    if (!this.finished) this.socket.write(frame);
  }

  private fail(error: unknown): void {
    if (this.finished) return;
    const code = error instanceof WebSocketProtocolError ? error.closeCode : CLOSE_INTERNAL_ERROR;
    const reason = error instanceof Error ? error.message : 'WebSocket error';
    if (!this.closeSent) {
      this.closeSent = true;
      this.write(encodeCloseFrame(code, reason));
    }
    this.socket.end();
    this.finish();
  }

  private readonly finish = (): void => {
    if (this.finished) return;
    this.finished = true;
    this.handlers?.onClose?.();
  };
}
