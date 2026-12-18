import { describe, expect, test } from 'bun:test';

import { busPrisma } from './bus.spec-support';
import { BusService } from './bus.service';

import type { BusNotification, BusRecipient } from './bus.types';

class Recipient implements BusRecipient {
  readonly received: BusNotification[] = [];

  send(notifications: readonly BusNotification[]): void {
    this.received.push(...notifications);
  }
}

describe('BusService', () => {
  test('publishes to the subscribers of the channel only', async () => {
    const prisma = busPrisma();
    const bus = new BusService(prisma);
    const first = new Recipient();
    const second = new Recipient();
    await bus.subscribe(first, ['alpha']);
    await bus.subscribe(second, ['beta']);

    const notification = await bus.publish('alpha', 'demo/alpha', { n: 1 });

    expect(notification).toEqual({ id: 1, message: { type: 'demo/alpha', payload: { n: 1 } } });
    expect(first.received).toEqual([notification]);
    expect(second.received).toEqual([]);
    expect(await bus.lastId()).toBe(1);
    // The stored row is the durable log, Odoo's bus_bus.
    expect(prisma.busMessages).toHaveLength(1);
    expect(prisma.busMessages[0].channel).toBe('alpha');
  });

  test('subscribe replaces the channel set', async () => {
    const bus = new BusService(busPrisma());
    const recipient = new Recipient();
    await bus.subscribe(recipient, ['alpha', 'beta']);
    await bus.subscribe(recipient, ['alpha']);

    await bus.publish('beta', 'demo/beta', null);
    expect(recipient.received).toEqual([]);

    await bus.publish('alpha', 'demo/alpha', null);
    expect(recipient.received).toHaveLength(1);
  });

  test('unsubscribe removes every channel of the recipient', async () => {
    const bus = new BusService(busPrisma());
    const recipient = new Recipient();
    await bus.subscribe(recipient, ['alpha', 'beta']);
    bus.unsubscribe(recipient);

    await bus.publish('alpha', 'demo/alpha', null);
    await bus.publish('beta', 'demo/beta', null);
    expect(recipient.received).toEqual([]);
  });

  test('catch-up returns the stored history after last for the added channels', async () => {
    const bus = new BusService(busPrisma());
    await bus.publish('alpha', 'demo/alpha', 1);
    await bus.publish('beta', 'demo/beta', 2);
    await bus.publish('alpha', 'demo/alpha', 3);
    const recipient = new Recipient();

    const missed = await bus.subscribe(recipient, ['alpha'], 0);
    expect(missed.map(({ id }) => id)).toEqual([1, 3]);
    // Already subscribed: a second subscribe has nothing to add.
    expect(await bus.subscribe(recipient, ['alpha'], 0)).toEqual([]);
    expect(await bus.subscribe(recipient, ['alpha'], 3)).toEqual([]);
  });

  test('exists answers whether the notification is still stored', async () => {
    const bus = new BusService(busPrisma());
    await bus.publish('alpha', 'demo/alpha', 1);
    expect(await bus.exists(1)).toBe(true);
    expect(await bus.exists(2)).toBe(false);
    expect(await bus.lastId()).toBe(1);
  });

  test('lastId of an empty bus is 0', async () => {
    const bus = new BusService(busPrisma());
    expect(await bus.lastId()).toBe(0);
  });
});
