/**
 * Pure decisions ported from Odoo 20 addon `portal_discuss` (pinned ref
 * 67611077d3ee). Every function is DB-free: callers supply the partner id,
 * member counts, email sets and route inputs that Odoo reads from the ORM,
 * request or browser.
 */

export type DiscussCounterPermission = 'read';

/** Portal counter spec for the Discuss entry (controllers/portal.py). */
export type DiscussCounterSpec = {
  model: 'discuss.channel.member';
  domain: [
    ['partner_id', '=', number],
    ['is_unread', '=', true],
  ];
  permission: DiscussCounterPermission;
};

/** Static data of the `portal_discuss.portal_entry_discuss` record. */
export type DiscussPortalEntry = {
  xmlId: string;
  name: string;
  description: string;
  url: string;
  imagePath: string;
  placeholderCount: 'discuss_count';
  isConfigCard: boolean;
};

/** Store globals injected by the /my/conversations portal page. */
export type DiscussPortalStoreValues = {
  companyName: string;
  inPublicPage: true;
};

export const DISCUSS_PORTAL_ENTRY_XMLID = 'portal_discuss.portal_entry_discuss' as const;
export const DISCUSS_PORTAL_PATH = '/my/conversations' as const;
export const DISCUSS_COUNTER_MODEL = 'discuss.channel.member' as const;
export const DISCUSS_COUNTER_PERMISSION: DiscussCounterPermission = 'read';

/** Mirrors `data/portal_entry_data.xml` (noupdate=1). */
export const DISCUSS_PORTAL_ENTRY: DiscussPortalEntry = {
  xmlId: DISCUSS_PORTAL_ENTRY_XMLID,
  name: 'Discuss',
  description: 'Access your conversations',
  url: DISCUSS_PORTAL_PATH,
  imagePath: 'portal_discuss/static/src/img/portal-discuss.png',
  placeholderCount: 'discuss_count',
  isConfigCard: true,
};

/**
 * Counter spec used by the portal home for `discuss_count`.
 *
 * Odoo: domain on `discuss.channel.member` where partner is the current user
 * and the membership is unread; permission `read`.
 */
export function discussCounterSpec(partnerId: number): DiscussCounterSpec {
  return {
    model: DISCUSS_COUNTER_MODEL,
    domain: [
      ['partner_id', '=', partnerId],
      ['is_unread', '=', true],
    ],
    permission: DISCUSS_COUNTER_PERMISSION,
  };
}

/** Whether `placeholder_count` is the Discuss counter handled by this addon. */
export function isDiscussPortalCounter(placeholderCount: string): boolean {
  return placeholderCount === DISCUSS_PORTAL_ENTRY.placeholderCount;
}

/**
 * Portal docs-entry badge rule added by `portal_templates.xml`: the discuss
 * counter is shown as a badge (same condition as other badge counters).
 */
export function shouldShowCounterAsBadge(placeholderCount: string): boolean {
  return isDiscussPortalCounter(placeholderCount);
}

/**
 * Visibility decision for the Discuss portal card (models/portal_entry.py).
 *
 * Odoo shows the entry only when the current partner has at least one
 * `discuss.channel.member` record (any channel, read or unread).
 */
export function isDiscussPortalEntryVisible(memberCount: number): boolean {
  return memberCount > 0;
}

/**
 * Apply the Discuss card visibility rule to a visible-entry id list, mirroring
 * `_filter_visible_portal_cards`.
 *
 * The discuss entry is toggled only when it exists and is present in the
 * current candidate set (`discussEntryInSelf`). When not applicable the list
 * is returned unchanged (a new array).
 */
export function applyDiscussPortalEntryVisibility<T>(options: {
  visibleEntryIds: readonly T[];
  discussEntryId: T;
  discussEntryInSelf: boolean;
  discussEntryExists: boolean;
  hasChannelMember: boolean;
}): T[] {
  const {
    visibleEntryIds,
    discussEntryId,
    discussEntryInSelf,
    discussEntryExists,
    hasChannelMember,
  } = options;
  const visible = [...visibleEntryIds];
  if (!discussEntryExists || !discussEntryInSelf) {
    return visible;
  }
  const index = visible.indexOf(discussEntryId);
  if (hasChannelMember) {
    if (index === -1) {
      visible.push(discussEntryId);
    }
    return visible;
  }
  if (index !== -1) {
    visible.splice(index, 1);
  }
  return visible;
}

/**
 * Override invite URLs for portal users (models/discuss_channel.py).
 *
 * Odoo starts from `super()._get_invite_urls_by_emails(emails)`, then for
 * active share users whose normalized email is in the request, replaces the URL
 * with the portal conversation route for this channel. Non-portal emails keep
 * the base URL; unknown emails are ignored.
 */
export function resolvePortalDiscussInviteUrls(options: {
  baseUrlsByEmail: Readonly<Record<string, string>>;
  portalUserEmails: readonly string[];
  channelId: number;
}): Record<string, string> {
  const { baseUrlsByEmail, portalUserEmails, channelId } = options;
  const resolved: Record<string, string> = { ...baseUrlsByEmail };
  const portalPath = discussPortalChannelPath(channelId);
  for (const email of portalUserEmails) {
    if (Object.hasOwn(resolved, email)) {
      resolved[email] = portalPath;
    }
  }
  return resolved;
}

/** Portal conversation list route (controllers/public_page.py). */
export function discussPortalChannelPath(channelId: number): string {
  return `${DISCUSS_PORTAL_PATH}/${channelId}`;
}

/** Discuss web-client channel route used by the history patch. */
export function discussChannelPath(channelId: number | string): string {
  return `/discuss/channel/${channelId}`;
}

/**
 * History-replacement target for the portal discuss client action patch.
 *
 * Odoo patches `DiscussClientAction.setup`: when the current pathname starts
 * with `/my/conversations/`, it replaces browser history with
 * `/discuss/channel/<thread.id><location.search>`. Returns `null` when the
 * patch does not apply.
 */
export function discussPortalHistoryPath(options: {
  pathname: string;
  threadId: number | string;
  search?: string;
}): string | null {
  const { pathname, threadId, search = '' } = options;
  if (!pathname.startsWith(`${DISCUSS_PORTAL_PATH}/`)) {
    return null;
  }
  return `${discussChannelPath(threadId)}${search}`;
}

/** Store values for the /my/conversations portal page (public_page.py). */
export function discussPortalStoreValues(companyName: string): DiscussPortalStoreValues {
  return {
    companyName,
    inPublicPage: true,
  };
}
