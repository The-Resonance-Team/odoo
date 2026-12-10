import { Injectable } from '@nestjs/common';
import {
  computeDateDone,
  computeDelayLabel,
  computeDisplayName,
  computeFollowerDisplayName,
  computeHasError,
  computeNeedaction,
  computePreview,
  computeState,
  computeSummary,
} from '@odoo/addon-mail';
import { PrismaService } from '@odoo/pkg-db';

import { assertId, assertOptionalId, pageBounds } from '../common/read-input';
import { resolveTranslatedText } from '../common/translated-text';
import {
  assertInstant,
  assertLanguage,
  assertOptionalBoolean,
  assertResModel,
  assertTimeZone,
} from './mail-read.input';
import {
  ACTIVITY_SELECT,
  calendarDate,
  FOLLOWER_SELECT,
  MESSAGE_SELECT,
  notificationStatus,
  toPortId,
} from './mail-read.rows';

import type { DelayUnit } from '@odoo/addon-mail';
import type { ActivityRow, FollowerRow, MessageRow } from './mail-read.rows';
import type {
  MailActivityRead,
  MailFollowerRead,
  MailMessageRead,
  MailRecordReadInput,
  MailRecordReadResult,
} from './mail-read.types';

/**
 * Read-only mail aggregate of one record (its mail.message, mail.followers and
 * mail.activity rows) through Prisma, normalized with the pure addon-mail
 * ports: message preview and notification flags, follower display name, and
 * activity state, done date, summary, display name and delay label. No write,
 * no route and no authorization of its own: the caller must be trusted
 * internal code.
 *
 * A record is identified by Odoo's polymorphic (res_model, res_id) pair, so
 * the only existence check storage allows is the model registry: an
 * unregistered model reads as not found. Access rules, company rules and
 * per-record existence are not modelled.
 */
@Injectable()
export class MailReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getRecordMail(input: MailRecordReadInput): Promise<MailRecordReadResult | null> {
    const resModel = assertResModel(input.resModel);
    const resId = assertId(input.resId, 'resId');
    const language = assertLanguage(input.language);
    const now = input.now === undefined ? new Date() : assertInstant(input.now);
    const timeZone = assertTimeZone(input.timeZone);
    const partnerId = assertOptionalId(input.partnerId, 'partnerId');
    const includeArchived =
      assertOptionalBoolean(input.includeArchivedActivities, 'includeArchivedActivities') === true;
    const { limit, offset } = pageBounds(input.messageLimit, input.messageOffset);

    const model = await this.prisma.client.modelMetadata.findUnique({
      where: { technicalName: resModel },
      select: { id: true },
    });
    if (model === null) return null;

    // Odoo's active_test keeps active records; the rewrite stores the default
    // as NULL, so NULL must count as active.
    const activeFilter = includeArchived ? {} : { OR: [{ active: true }, { active: null }] };
    const messageWhere = { model: resModel, resId };
    const [messages, messageTotal, followers, activities] = await Promise.all([
      this.prisma.client.mailMessage.findMany({
        where: messageWhere,
        select: MESSAGE_SELECT,
        orderBy: { id: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.mailMessage.count({ where: messageWhere }),
      this.prisma.client.mailFollower.findMany({
        where: { resModel, resId },
        select: FOLLOWER_SELECT,
        orderBy: { id: 'asc' },
      }),
      this.prisma.client.mailActivity.findMany({
        where: { resModel, resId, ...activeFilter },
        select: ACTIVITY_SELECT,
        orderBy: [{ dateDeadline: 'asc' }, { id: 'asc' }],
      }),
    ]);

    return {
      resModel,
      resId,
      messages: messages.map((row) => this.toMessage(row, language, partnerId)),
      messageTotal,
      messageLimit: limit,
      messageOffset: offset,
      activities: activities.map((row) => this.toActivity(row, language, now, timeZone)),
      followers: followers.map((row) => this.toFollower(row, language)),
    };
  }

  private toMessage(
    row: MessageRow,
    language: string,
    partnerId: bigint | undefined,
  ): MailMessageRead {
    const notifications = row.notifications.map((notification) => ({
      partnerId: notification.resPartnerId === null ? null : toPortId(notification.resPartnerId),
      isRead: notification.isRead ?? false,
      status: notificationStatus(notification.notificationStatus),
    }));
    return {
      id: row.id,
      subject: row.subject,
      body: row.body,
      preview: computePreview(row.body),
      date: row.date,
      messageType: row.messageType,
      subtype:
        row.subtype === null
          ? null
          : { id: row.subtype.id, name: resolveTranslatedText(row.subtype.name, language) },
      parentId: row.parentId,
      messageId: row.messageId,
      author:
        row.author === null
          ? null
          : { id: row.author.id, name: row.author.name, email: row.author.email },
      authorGuestId: row.authorGuestId,
      emailFrom: row.emailFrom,
      isInternal: row.isInternal ?? false,
      hasError: computeHasError(notifications),
      needaction:
        partnerId === undefined ? null : computeNeedaction(notifications, toPortId(partnerId)),
      attachmentIds: row.attachments.map((attachment) => attachment.attachmentId),
    };
  }

  private toFollower(row: FollowerRow, language: string): MailFollowerRead {
    return {
      id: row.id,
      partner: { id: row.partner.id, name: row.partner.name, email: row.partner.email },
      displayName: computeFollowerDisplayName({ partnerDisplayName: row.partner.name }),
      subtypes: row.subtypes.map((link) => ({
        id: link.subtype.id,
        name: resolveTranslatedText(link.subtype.name, language),
      })),
      createdAt: row.createdAt,
    };
  }

  private toActivity(
    row: ActivityRow,
    language: string,
    now: Date,
    timeZone: string | null,
  ): MailActivityRead {
    const dateDeadline = calendarDate(row.dateDeadline);
    const storedDateDone = row.dateDone === null ? null : calendarDate(row.dateDone);
    const active = row.active ?? true;
    const typeName =
      row.activityType === null
        ? ''
        : (resolveTranslatedText(row.activityType.name, language) ?? '');
    const typeSummary =
      row.activityType === null ? null : resolveTranslatedText(row.activityType.summary, language);
    const summary = computeSummary({ summary: row.summary, typeSummary, typeName });
    const activityType =
      row.activityType === null
        ? null
        : {
            id: row.activityType.id,
            name: typeName,
            summary: typeSummary,
            delayCount: row.activityType.delayCount ?? 0,
            delayUnit: row.activityType.delayUnit,
            delayFrom: row.activityType.delayFrom,
            delayLabel: computeDelayLabel({
              delayCount: row.activityType.delayCount ?? 0,
              delayUnit: row.activityType.delayUnit as DelayUnit,
            }),
          };
    return {
      id: row.id,
      activityType,
      userId: row.userId,
      roleId: row.roleId,
      summary,
      displayName: computeDisplayName(summary, activityType?.name ?? ''),
      note: row.note,
      dateDeadline,
      dateDone: computeDateDone({ active, dateDone: storedDateDone, now }),
      storedDateDone,
      state: computeState({ active, dateDeadline, now, timeZone: row.userTz ?? timeZone }),
      active,
      automated: row.automated ?? false,
      resName: row.resName,
      userTz: row.userTz,
    };
  }
}
