import type { CalendarDate, NotificationStatus } from '@odoo/addon-mail';

export const MESSAGE_SELECT = {
  id: true,
  subject: true,
  body: true,
  date: true,
  messageType: true,
  parentId: true,
  messageId: true,
  authorGuestId: true,
  emailFrom: true,
  isInternal: true,
  author: { select: { id: true, name: true, email: true } },
  subtype: { select: { id: true, name: true } },
  attachments: { select: { attachmentId: true }, orderBy: { attachmentId: 'asc' } },
  notifications: { select: { resPartnerId: true, isRead: true, notificationStatus: true } },
} as const;

export const FOLLOWER_SELECT = {
  id: true,
  createdAt: true,
  partner: { select: { id: true, name: true, email: true } },
  subtypes: {
    select: { subtype: { select: { id: true, name: true } } },
    orderBy: { subtypeId: 'asc' },
  },
} as const;

export const ACTIVITY_SELECT = {
  id: true,
  userId: true,
  roleId: true,
  summary: true,
  note: true,
  dateDeadline: true,
  dateDone: true,
  active: true,
  automated: true,
  resName: true,
  userTz: true,
  activityType: {
    select: {
      id: true,
      name: true,
      summary: true,
      delayCount: true,
      delayUnit: true,
      delayFrom: true,
    },
  },
} as const;

export interface MessageRow {
  readonly id: bigint;
  readonly subject: string | null;
  readonly body: string | null;
  readonly date: Date | null;
  readonly messageType: string;
  readonly parentId: bigint | null;
  readonly messageId: string | null;
  readonly authorGuestId: bigint | null;
  readonly emailFrom: string | null;
  readonly isInternal: boolean | null;
  readonly author: {
    readonly id: bigint;
    readonly name: string | null;
    readonly email: string | null;
  } | null;
  readonly subtype: { readonly id: bigint; readonly name: unknown } | null;
  readonly attachments: readonly { readonly attachmentId: bigint }[];
  readonly notifications: readonly {
    readonly resPartnerId: bigint | null;
    readonly isRead: boolean | null;
    readonly notificationStatus: string | null;
  }[];
}

export interface FollowerRow {
  readonly id: bigint;
  readonly createdAt: Date | null;
  readonly partner: {
    readonly id: bigint;
    readonly name: string | null;
    readonly email: string | null;
  };
  readonly subtypes: readonly {
    readonly subtype: { readonly id: bigint; readonly name: unknown };
  }[];
}

export interface ActivityRow {
  readonly id: bigint;
  readonly userId: bigint | null;
  readonly roleId: bigint | null;
  readonly summary: string | null;
  readonly note: string | null;
  readonly dateDeadline: Date;
  readonly dateDone: Date | null;
  readonly active: boolean | null;
  readonly automated: boolean | null;
  readonly resName: string | null;
  readonly userTz: string | null;
  readonly activityType: {
    readonly id: bigint;
    readonly name: unknown;
    readonly summary: unknown;
    readonly delayCount: number | null;
    readonly delayUnit: string;
    readonly delayFrom: string;
  } | null;
}

/** A stored @db.Date column is a UTC-midnight Date; its ISO prefix is the calendar day. */
export function calendarDate(value: Date): CalendarDate {
  return value.toISOString().slice(0, 10);
}

/**
 * addon-mail's notification port types ids as numbers while the rewrite stores
 * bigint. Odoo ids are int4, so every source value is an exact double; a
 * widened value above 2**53 is a documented gap.
 */
export function toPortId(id: bigint): number {
  return Number(id);
}

const NOTIFICATION_STATUSES: ReadonlySet<string> = new Set([
  'ready',
  'sent',
  'bounce',
  'exception',
  'canceled',
]);

/** Unknown stored statuses are not one of the known selection values. */
export function notificationStatus(value: string | null): NotificationStatus | null {
  return value !== null && NOTIFICATION_STATUSES.has(value) ? (value as NotificationStatus) : null;
}
