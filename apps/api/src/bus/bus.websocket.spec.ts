import 'reflect-metadata';

import { WsAuthenticator } from '@nestjs/authentication';
import { HttpAdapterHost } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaService } from '@odoo/pkg-db';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createServer, type Server as HttpServer } from 'node:http';

import { BusGateway } from './bus.gateway';
import { busPrisma } from './bus.spec-support';
import { BusService } from './bus.service';

import type { AddressInfo } from 'node:net';

interface TestClient {
  close?: (code?: number, reason?: string) => void;
}

type Authenticate = (client: TestClient, request: unknown) => Promise<unknown>;

function opened(socket: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (socket.readyState === WebSocket.OPEN) return resolve();
    socket.addEventListener('open', () => resolve(), { once: true });
    socket.addEventListener('error', () => reject(new Error('websocket failed')), {
      once: true,
    });
  });
}

function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (predicate()) return resolve();
      if (Date.now() - start > timeoutMs) {
        return reject(new Error('timed out waiting for the websocket'));
      }
      setTimeout(tick, 10);
    };
    tick();
  });
}

describe('bus over websocket', () => {
  let server: HttpServer;
  let moduleRef: TestingModule;
  let gateway: BusGateway;
  let authenticate: Authenticate;
  let port: number;

  beforeAll(async () => {
    server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as AddressInfo).port;
    authenticate = async () => ({ user: { id: 1 }, session: { id: 'session' } });
    moduleRef = await Test.createTestingModule({
      providers: [
        BusService,
        BusGateway,
        { provide: PrismaService, useValue: busPrisma() },
        {
          provide: WsAuthenticator,
          useValue: {
            authenticateConnection: (client: TestClient, request: unknown) =>
              authenticate(client, request),
          },
        },
        {
          provide: HttpAdapterHost,
          useValue: { httpAdapter: { getHttpServer: () => server } },
        },
      ],
    }).compile();
    gateway = moduleRef.get(BusGateway);
    gateway.onApplicationBootstrap();
  });

  afterAll(async () => {
    gateway.onApplicationShutdown();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await moduleRef.close();
  });

  test('subscribe then send delivers the dispatched notification', async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/websocket`);
    const messages: unknown[] = [];
    socket.addEventListener('message', (event) => messages.push(JSON.parse(String(event.data))));
    await opened(socket);

    socket.send(
      JSON.stringify({
        event_name: 'subscribe',
        data: { channels: ['demo'], last: null, check_outdated: false },
      }),
    );
    socket.send(
      JSON.stringify({
        event_name: 'send',
        data: { channel: 'demo', type: 'demo/echo', payload: { n: 1 } },
      }),
    );

    await waitFor(() => messages.length === 1);
    expect(messages[0]).toEqual([{ id: 1, message: { type: 'demo/echo', payload: { n: 1 } } }]);
    socket.close();
  });

  test('a refused handshake is closed with the policy-violation code', async () => {
    authenticate = async (client) => {
      client.close?.(1008, 'Unauthorized');
      return null;
    };
    const socket = new WebSocket(`ws://127.0.0.1:${port}/websocket`);
    const closed = new Promise<CloseEvent>((resolve) => {
      socket.addEventListener('close', resolve, { once: true });
    });
    await opened(socket);
    expect((await closed).code).toBe(1008);
    authenticate = async () => ({ user: { id: 1 }, session: { id: 'session' } });
  });
});
