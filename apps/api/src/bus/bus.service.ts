import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import type { BusMessage, BusNotification, BusRecipient } from './bus.types';

/** The stored columns this service reads back. */
interface BusRow {
  readonly id: bigint;
  readonly message: string | null;
}

function toNotification(row: BusRow): BusNotification | null {
  if (row.message === null) return null;
  let message: unknown;
  try {
    message = JSON.parse(row.message);
  } catch {
    return null;
  }
  if (typeof message !== 'object' || message === null) return null;
  const { type, payload } = message as Record<string, unknown>;
  if (typeof type !== 'string') return null;
  return { id: Number(row.id), message: { type, payload } };
}

/**
 * The bus message log and the subscriptions of this process.
 *
 * Odoo's bus (addons/bus/models/bus.py, bus_dispatcher.py) stores notifications
 * in bus_bus, wakes its dispatcher through PostgreSQL NOTIFY and shares
 * subscriptions across workers. The rewrite stores the same rows in the
 * BusMessage table (pkg-db) and dispatches inside the serving process:
 * subscriptions live in memory, and the stored rows serve `last` catch-up.
 */
@Injectable()
export class BusService {
  private readonly recipientsByChannel = new Map<string, Set<BusRecipient>>();
  private readonly channelsByRecipient = new Map<BusRecipient, Set<string>>();

  constructor(private readonly prisma: PrismaService) {}

  /** bus.bus._bus_last_id(): the highest notification id, 0 when none. */
  async lastId(): Promise<number> {
    const { _max } = await this.prisma.client.busMessage.aggregate({ _max: { id: true } });
    return _max.id === null ? 0 : Number(_max.id);
  }

  /** Whether bus_bus still has the notification (Odoo's check_outdated test). */
  async exists(id: number): Promise<boolean> {
    const row = await this.prisma.client.busMessage.findUnique({
      where: { id: BigInt(id) },
      select: { id: true },
    });
    return row !== null;
  }

  /**
   * Replaces the recipient's subscriptions, as the websocket worker's
   * subscribe event does, and returns the stored notifications after `last`
   * for the channels just added (Odoo's catch-up).
   */
  async subscribe(
    recipient: BusRecipient,
    channels: readonly string[],
    last: number | null = null,
  ): Promise<BusNotification[]> {
    const next = new Set(channels);
    const current = this.channelsByRecipient.get(recipient) ?? new Set<string>();
    for (const channel of current) {
      if (!next.has(channel)) this.detach(recipient, channel);
    }
    const added = [...next].filter((channel) => !current.has(channel));
    for (const channel of next) this.attach(recipient, channel);
    this.channelsByRecipient.set(recipient, next);
    if (last === null || added.length === 0) return [];
    const rows = await this.prisma.client.busMessage.findMany({
      where: { channel: { in: added }, id: { gt: BigInt(last) } },
      orderBy: { id: 'asc' },
    });
    return rows.flatMap((row) => toNotification(row) ?? []);
  }

  /** Removes every subscription of the recipient (its websocket closed). */
  unsubscribe(recipient: BusRecipient): void {
    const channels = this.channelsByRecipient.get(recipient);
    if (!channels) return;
    for (const channel of channels) this.detach(recipient, channel);
    this.channelsByRecipient.delete(recipient);
  }

  /**
   * Stores and publishes one notification, Odoo's bus.bus._sendone(): the row
   * is the durable log (bus_bus) and the local subscribers get it immediately.
   */
  async publish(channel: string, type: string, payload: unknown): Promise<BusNotification> {
    const message: BusMessage = { type, payload };
    const row = await this.prisma.client.busMessage.create({
      data: { channel, message: JSON.stringify(message), createdAt: new Date() },
    });
    const notification: BusNotification = { id: Number(row.id), message };
    for (const recipient of this.recipientsByChannel.get(channel) ?? []) {
      recipient.send([notification]);
    }
    return notification;
  }

  private attach(recipient: BusRecipient, channel: string): void {
    const recipients = this.recipientsByChannel.get(channel) ?? new Set<BusRecipient>();
    recipients.add(recipient);
    this.recipientsByChannel.set(channel, recipients);
  }

  private detach(recipient: BusRecipient, channel: string): void {
    const recipients = this.recipientsByChannel.get(channel);
    if (!recipients) return;
    recipients.delete(recipient);
    if (recipients.size === 0) this.recipientsByChannel.delete(channel);
  }
}
