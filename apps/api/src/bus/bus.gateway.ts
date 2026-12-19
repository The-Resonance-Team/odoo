import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { WsAuthenticator } from '@nestjs/authentication';
import { HttpAdapterHost } from '@nestjs/core';

import { parseBusEvent, parseSendEvent, parseSubscribeEvent } from './bus.protocol';
import { BusService } from './bus.service';
import { WebSocketConnection } from './websocket.connection';
import { WebSocketUpgradeServer } from './websocket.server';

import type { Server as HttpServer } from 'node:http';
import type { BusRecipient } from './bus.types';

/** Odoo's websocket route (addons/bus/controllers/websocket.py). */
const WEBSOCKET_PATH = '/websocket';
/** ir.websocket._build_bus_channel_list always adds broadcast. */
const BROADCAST_CHANNEL = 'broadcast';

/**
 * The /websocket endpoint of the API. It authenticates the upgrade with the
 * session cookie through the same providers as HTTP routes, then serves the
 * Odoo bus protocol: `subscribe` replaces the connection's channels and
 * `send` publishes a demonstration notification.
 */
@Injectable()
export class BusGateway implements OnApplicationBootstrap, OnApplicationShutdown {
  private upgradeServer: WebSocketUpgradeServer | null = null;

  constructor(
    private readonly bus: BusService,
    private readonly authenticator: WsAuthenticator,
    private readonly adapterHost: HttpAdapterHost,
  ) {}

  onApplicationBootstrap(): void {
    const server = this.adapterHost.httpAdapter?.getHttpServer() as HttpServer | undefined;
    if (!server) return;
    this.upgradeServer = new WebSocketUpgradeServer({
      server,
      path: WEBSOCKET_PATH,
      onConnection: (connection) => void this.handleConnection(connection),
    });
    this.upgradeServer.attach();
  }

  onApplicationShutdown(): void {
    this.upgradeServer?.close();
    this.upgradeServer = null;
  }

  /**
   * Authenticates the handshake through the session provider (the same guard
   * and store as HTTP routes) and serves messages in order. Messages that
   * arrive before authentication finishes are queued, not dropped.
   */
  private async handleConnection(connection: WebSocketConnection): Promise<void> {
    const recipient: BusRecipient = {
      send: (notifications) => connection.send(JSON.stringify(notifications)),
    };
    const pending: string[] = [];
    let authenticated = false;
    let queue: Promise<void> = Promise.resolve();
    const enqueue = (text: string): void => {
      queue = queue
        .then(() => this.handleMessage(connection, recipient, text))
        .catch(() => undefined);
    };
    connection.setHandlers({
      onMessage: (text) => {
        if (authenticated) enqueue(text);
        else pending.push(text);
      },
      onClose: () => this.bus.unsubscribe(recipient),
    });
    // WsAuthenticator stores the upgrade request on the client, runs the
    // registered providers (SessionAuth reads the cookie) and closes the
    // client with 1008 when no provider accepts it.
    const result = await this.authenticator.authenticateConnection(
      {
        request: connection.request,
        close: (code?: number, reason?: string) => connection.close(code, reason),
      },
      connection.request,
    );
    if (!result) return;
    authenticated = true;
    for (const text of pending.splice(0)) enqueue(text);
  }

  private async handleMessage(
    connection: WebSocketConnection,
    recipient: BusRecipient,
    text: string,
  ): Promise<void> {
    const event = parseBusEvent(text);
    if (!event) return;
    if (event.eventName === 'subscribe') {
      const data = parseSubscribeEvent(event.data);
      if (!data) return;
      const max = await this.bus.lastId();
      const last = data.last === null ? null : Math.min(data.last, max);
      const outdated =
        data.checkOutdated && data.last !== null && !(await this.bus.exists(data.last));
      const channels = [BROADCAST_CHANNEL, ...data.channels.filter((c) => c !== BROADCAST_CHANNEL)];
      const missed = await this.bus.subscribe(recipient, channels, last);
      if (outdated) {
        connection.send(
          JSON.stringify([{ type: 'bus/subscription_outdated', payload: null, internal: true }]),
        );
      }
      if (data.last !== null && data.last > max) {
        connection.send(
          JSON.stringify([{ type: 'bus/last_id_reset', payload: max, internal: true }]),
        );
      }
      if (missed.length > 0) connection.send(JSON.stringify(missed));
      return;
    }
    if (event.eventName === 'send') {
      const data = parseSendEvent(event.data);
      if (data) await this.bus.publish(data.channel, data.type, data.payload);
    }
  }
}
