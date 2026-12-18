import type { PrismaService } from '@odoo/pkg-db';

import { MailReadService } from '../../src/mail-read/mail-read.service';

/** One recorded Prisma call: the delegate operation and its arguments. */
export interface Call {
  readonly operation: string;
  readonly args: unknown;
}

export type Answer = (args: unknown) => unknown;

/**
 * Minimal Prisma client: each delegate operation answers through the given
 * function and records its arguments. An operation without an answer throws,
 * so a test proves exactly which queries a read performs.
 */
export function fakePrisma(answers: {
  model?: Answer;
  messages?: Answer;
  messageCount?: Answer;
  followers?: Answer;
  activities?: Answer;
}): { service: MailReadService; calls: Call[] } {
  const calls: Call[] = [];
  const answer =
    (operation: string, fn: Answer | undefined) =>
    async (args: unknown): Promise<unknown> => {
      calls.push({ operation, args });
      if (fn === undefined) throw new Error(operation + ' must not be called');
      return fn(args);
    };
  const client = {
    modelMetadata: { findUnique: answer('modelMetadata.findUnique', answers.model) },
    mailMessage: {
      findMany: answer('mailMessage.findMany', answers.messages),
      count: answer('mailMessage.count', answers.messageCount),
    },
    mailFollower: { findMany: answer('mailFollower.findMany', answers.followers) },
    mailActivity: { findMany: answer('mailActivity.findMany', answers.activities) },
  };
  return { service: new MailReadService({ client } as unknown as PrismaService), calls };
}

/** The registry always resolves in these tests unless a test says otherwise. */
export const registered: Answer = () => ({ id: 1n });
export const none: Answer = () => [];
export const zero: Answer = () => 0;

export const NOW = new Date('2026-01-04T16:00:00Z');

export function messageRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 11n,
    subject: null,
    body: null,
    date: null,
    messageType: 'comment',
    parentId: null,
    messageId: null,
    authorGuestId: null,
    emailFrom: null,
    isInternal: null,
    author: null,
    subtype: null,
    attachments: [{ attachmentId: 3n }],
    notifications: [
      { resPartnerId: 7n, isRead: false, notificationStatus: 'ready' },
      { resPartnerId: null, isRead: null, notificationStatus: 'not-a-status' },
    ],
    ...overrides,
  };
}

export function activityRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 21n,
    userId: null,
    roleId: null,
    summary: 'Stored summary',
    note: null,
    dateDeadline: new Date('2026-01-05T00:00:00Z'),
    dateDone: null,
    active: null,
    automated: null,
    resName: null,
    userTz: null,
    activityType: null,
    ...overrides,
  };
}

// Kept out of the test glob (*.test.ts): shared fixtures only.
