/** `_portal_get_default_format_properties_names` (mail_message.py:52-76). */
const PORTAL_FORMAT_PROPERTIES = [
  'attachment_ids',
  'author_id',
  'author_guest_id',
  'body',
  'date',
  'id',
  'is_bookmarked',
  'is_internal',
  'is_message_subtype_note',
  'message_type',
  'model',
  'published_date_str',
  'res_id',
  'subtype_id',
] as const;

/**
 * `_portal_get_default_format_properties_names` (mail_message.py:52-76): the
 * fields and derived properties formatted for the portal chatter.
 */
export function getDefaultFormatPropertiesNames(): Set<string> {
  return new Set(PORTAL_FORMAT_PROPERTIES);
}

/**
 * The `is_message_subtype_note` value of `_portal_message_format`
 * (mail_message.py:113-114): Odoo compares `(subtype_id or [False, ''])[0]`
 * with the `mail.mt_note` id.
 */
export function isMessageSubtypeNote(
  subtypeId: number | null | undefined,
  noteId: number,
): boolean {
  return (subtypeId ?? null) === noteId;
}

/** The message values `_compute_is_current_user_or_guest_author` reads (mail_message.py:11-29). */
export interface PortalAuthorMessage {
  readonly authorId: number | null;
  readonly model: string;
  readonly resId: number;
  readonly isCurrentUserOrGuestAuthor?: boolean;
}

/**
 * `_compute_is_current_user_or_guest_author` (mail_message.py:11-29): only
 * when the portal data has a partner and a thread of the right types (modelled
 * as non-null ids here), a message authored by that partner on that thread is
 * flagged. Non-matching messages keep their previous value; Odoo never sets
 * them back to false.
 */
export function applyCurrentUserOrGuestAuthor(
  messages: readonly PortalAuthorMessage[],
  portalData: {
    readonly portalPartnerId: number | null;
    readonly portalThreadModel: string;
    readonly portalThreadId: number | null;
  },
): PortalAuthorMessage[] {
  if (portalData.portalPartnerId === null || portalData.portalThreadId === null) {
    return [...messages];
  }
  return messages.map((message) =>
    message.authorId === portalData.portalPartnerId &&
    message.model === portalData.portalThreadModel &&
    message.resId === portalData.portalThreadId
      ? { ...message, isCurrentUserOrGuestAuthor: true }
      : message,
  );
}

/**
 * `_portal_message_format_attachments` mimetype branch (mail_message.py:185-189):
 * Safari gets `application/octet-stream` for video attachments.
 */
export function normalizeAttachmentMimetype(
  mimetype: string | false | null,
  isSafari: boolean,
): string | false | null {
  if (isSafari && (mimetype || '').includes('video')) return 'application/octet-stream';
  return mimetype;
}

/** One reaction as read from `mail.message.reaction`. */
export interface ReactionInput {
  readonly id: number;
  readonly content: string;
  readonly guest?: { readonly id: number; readonly name: string } | null;
  readonly partner?: { readonly id: number; readonly name: string } | null;
}

/** One reaction group of `_portal_message_format` (mail_message.py:120-141). */
export interface ReactionGroup {
  readonly content: string;
  readonly count: number;
  readonly guests: readonly { readonly id: number; readonly name: string }[];
  readonly message: number;
  readonly partners: readonly { readonly id: number; readonly name: string }[];
}

/**
 * The reaction grouping of `_portal_message_format`
 * (mail_message.py:120-141): Odoo's `groupby` groups all reactions by content
 * (not only consecutive ones, `odoo/tools/misc.py:1169-1178`), and the union
 * recordset deduplicates guests and partners by id.
 */
export function groupReactions(
  reactions: readonly ReactionInput[],
  messageId: number,
): ReactionGroup[] {
  const groups = new Map<
    string,
    {
      content: string;
      count: number;
      guests: Map<number, { id: number; name: string }>;
      partners: Map<number, { id: number; name: string }>;
    }
  >();
  for (const reaction of reactions) {
    let group = groups.get(reaction.content);
    if (!group) {
      group = { content: reaction.content, count: 0, guests: new Map(), partners: new Map() };
      groups.set(reaction.content, group);
    }
    group.count += 1;
    if (reaction.guest) group.guests.set(reaction.guest.id, reaction.guest);
    if (reaction.partner) group.partners.set(reaction.partner.id, reaction.partner);
  }
  return [...groups.values()].map((group) => ({
    content: group.content,
    count: group.count,
    guests: [...group.guests.values()],
    message: messageId,
    partners: [...group.partners.values()],
  }));
}

/**
 * The `author_id` value of `_portal_message_format`
 * (mail_message.py:143-150): id, name and avatar access token, or false.
 */
export function formatAuthor(
  author:
    | {
        readonly id: number;
        readonly name: string;
        readonly avatar128AccessToken: string | null;
      }
    | null
    | undefined,
): Record<string, unknown> | false {
  if (!author) return false;
  return {
    id: author.id,
    name: author.name,
    avatar_128_access_token: author.avatar128AccessToken,
  };
}

/**
 * The `thread` value of `_portal_message_format` (mail_message.py:150-155):
 * the message's model is checked against `mail.thread` (caller-supplied
 * boolean), with the record id and model.
 */
export function formatThread(input: {
  readonly hasMailThread: boolean;
  readonly resId: number;
  readonly model: string;
}): Record<string, unknown> {
  return { has_mail_thread: input.hasMailThread, id: input.resId, model: input.model };
}

/**
 * The `thread` value for a linked message (mail_message.py:164-170): the
 * record it points to, or false when it does not resolve.
 */
export function formatLinkedThread(
  record: { readonly id: number; readonly model: string; readonly displayName: string } | null,
): Record<string, unknown> | false {
  if (!record) return false;
  return { id: record.id, model: record.model, display_name: record.displayName };
}

/** Inputs of the pure `_portal_message_format` values (mail_message.py:78-174). */
export interface PortalMessageValuesInput {
  readonly body: string;
  readonly subtypeId: number | null;
  readonly noteId: number;
  readonly propertiesNames: ReadonlySet<string>;
  readonly date: string | null;
  /** `format_datetime(env, date)`, a locale/timezone-dependent caller value. */
  readonly formattedDate?: string;
  readonly reactions: readonly ReactionGroup[];
  readonly author: {
    readonly id: number;
    readonly name: string;
    readonly avatar128AccessToken: string | null;
  } | null;
  readonly hasMailThread: boolean;
  readonly resId: number;
  readonly model: string;
}

/**
 * The pure values of `_portal_message_format` (mail_message.py:107-159): the
 * markup body, the note flag, the published date string, reactions, author and
 * thread. The `_read_format` read, attachments, sudo, linked messages and
 * `ir.model.data` lookups are the caller's.
 */
export function formatMessageValues(input: PortalMessageValuesInput): Record<string, unknown> {
  const values: Record<string, unknown> = { body: ['markup', input.body] };
  if (input.propertiesNames.has('is_message_subtype_note')) {
    values.is_message_subtype_note = isMessageSubtypeNote(input.subtypeId, input.noteId);
  }
  if (input.propertiesNames.has('published_date_str')) {
    values.published_date_str = input.date ? (input.formattedDate ?? '') : '';
  }
  values.reactions = [...input.reactions];
  values.author_id = formatAuthor(input.author);
  values.thread = formatThread({
    hasMailThread: input.hasMailThread,
    resId: input.resId,
    model: input.model,
  });
  return values;
}

/**
 * `_portal_message_format_attachments` (mail_message.py:176-196): the Safari
 * mimetype fix plus the raw, thumbnail and (for the author) ownership tokens.
 * Token generation stays in the caller.
 */
export function formatAttachmentValues(
  attachment: Readonly<Record<string, unknown>> & {
    readonly id: number;
    readonly mimetype: string | false | null;
  },
  tokens: {
    readonly isSafari: boolean;
    readonly isCurrentUserOrGuestAuthor: boolean;
    readonly rawAccessToken: string;
    readonly thumbnailAccessToken: string;
    readonly ownershipToken?: string;
  },
): Record<string, unknown> {
  const values: Record<string, unknown> = {
    ...attachment,
    mimetype: normalizeAttachmentMimetype(attachment.mimetype, tokens.isSafari),
    raw_access_token: tokens.rawAccessToken,
    thumbnail_access_token: tokens.thumbnailAccessToken,
  };
  if (tokens.isCurrentUserOrGuestAuthor) values.ownership_token = tokens.ownershipToken;
  return values;
}
