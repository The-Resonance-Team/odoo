import type { ActivityState, CalendarDate } from '@odoo/addon-mail';

/**
 * One record mail data is attached to: Odoo's (res_model, res_id) pair.
 * The reference is polymorphic in storage (no foreign key), so a record id is
 * the caller's fact; the read only checks that the model is registered.
 */
export interface MailRecordReadInput {
  /** Odoo model name, e.g. 'res.partner'. */
  readonly resModel: string;
  /** Record id, a positive bigint. */
  readonly resId: bigint;
  /** Language for translated JSON fields (subtype and activity-type text). */
  readonly language?: string;
  /** The instant standing in for datetime.now(); defaults to new Date(). */
  readonly now?: Date;
  /** IANA timezone used when an activity has no stored user_tz; null is UTC. */
  readonly timeZone?: string | null;
  /** Current partner for the needaction compute; omitted leaves needaction null. */
  readonly partnerId?: bigint;
  /** Archived activities are skipped by default, like Odoo's active_test. */
  readonly includeArchivedActivities?: boolean;
  /** Message page: limit 1..200 (default 50), offset >= 0 (default 0). */
  readonly messageLimit?: number;
  readonly messageOffset?: number;
}

/** A partner reduced to the fields the mail read shows. */
export interface MailPartnerRead {
  readonly id: bigint;
  readonly name: string | null;
  readonly email: string | null;
}

/** A mail.message.subtype with its translated name resolved. */
export interface MailSubtypeRead {
  readonly id: bigint;
  readonly name: string | null;
}

/** One mail.message with the pure addon-mail computes applied. */
export interface MailMessageRead {
  readonly id: bigint;
  readonly subject: string | null;
  /** Inert stored HTML; never rendered or sanitized by this read. */
  readonly body: string | null;
  /** _compute_preview (addon-mail): inner content shortened to 190 columns. */
  readonly preview: string;
  readonly date: Date | null;
  readonly messageType: string;
  readonly subtype: MailSubtypeRead | null;
  readonly parentId: bigint | null;
  /** RFC Message-Id; not an identity. */
  readonly messageId: string | null;
  readonly author: MailPartnerRead | null;
  readonly authorGuestId: bigint | null;
  readonly emailFrom: string | null;
  /** Stored is_internal; NULL reads as Odoo's false default. */
  readonly isInternal: boolean;
  /** _compute_has_error (addon-mail) over this message's notifications. */
  readonly hasError: boolean;
  /** _compute_needaction (addon-mail); null when no current partner is given. */
  readonly needaction: boolean | null;
  readonly attachmentIds: readonly bigint[];
}

/** One mail.followers row with _compute_display_name applied. */
export interface MailFollowerRead {
  readonly id: bigint;
  readonly partner: MailPartnerRead;
  /** MailFollowers._compute_display_name (addon-mail). */
  readonly displayName: string;
  /** Subtype links, ordered by subtype id (PostgreSQL aggregation has no order). */
  readonly subtypes: readonly MailSubtypeRead[];
  readonly createdAt: Date | null;
}

/** The activity type reduced to what the activity read normalizes. */
export interface MailActivityTypeRead {
  readonly id: bigint;
  readonly name: string;
  readonly summary: string | null;
  readonly delayCount: number;
  /** Open selection string, e.g. 'days'. */
  readonly delayUnit: string;
  /** Open selection string, e.g. 'current_date'. */
  readonly delayFrom: string;
  /** _compute_delay_label (addon-mail); the unit label stays English. */
  readonly delayLabel: string;
}

/** One mail.activity with the pure addon-mail computes applied. */
export interface MailActivityRead {
  readonly id: bigint;
  readonly activityType: MailActivityTypeRead | null;
  readonly userId: bigint | null;
  readonly roleId: bigint | null;
  /** _compute_summary (addon-mail): type summary, summary, type name. */
  readonly summary: string;
  /** _compute_display_name (addon-mail): summary or the type name. */
  readonly displayName: string;
  readonly note: string | null;
  readonly dateDeadline: CalendarDate;
  /** _compute_date_done (addon-mail): null for an active activity. */
  readonly dateDone: CalendarDate | null;
  /** Stored date_done, kept for comparison with the computed one. */
  readonly storedDateDone: CalendarDate | null;
  /** _compute_state (addon-mail) in the stored user_tz, else the input timezone. */
  readonly state: ActivityState | null;
  /** Stored active; NULL reads as Odoo's true default. */
  readonly active: boolean;
  readonly automated: boolean;
  readonly resName: string | null;
  readonly userTz: string | null;
}

/** The mail aggregate of one record. */
export interface MailRecordReadResult {
  readonly resModel: string;
  readonly resId: bigint;
  /** One page, ordered like Odoo (id desc). */
  readonly messages: readonly MailMessageRead[];
  readonly messageTotal: number;
  readonly messageLimit: number;
  readonly messageOffset: number;
  /** Ordered like Odoo (date_deadline asc, id asc). */
  readonly activities: readonly MailActivityRead[];
  /** Ordered by id, the model's default order. */
  readonly followers: readonly MailFollowerRead[];
}
