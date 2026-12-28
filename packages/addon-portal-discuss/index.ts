/**
 * Public entry point of the Odoo 20 `portal_discuss` addon port: pure, DB-free
 * decisions for the portal Discuss bridge (portal entry card, unread-counter
 * spec, entry visibility, portal invite URLs, portal page/store constants and
 * the conversation URL/history patch). Implementation lives in `lib/` and is
 * private (packages/README.md); docs/diff/portal_discuss.md maps every Odoo
 * method to ported, gap or out of scope.
 */

export type {
  DiscussCounterPermission,
  DiscussCounterSpec,
  DiscussPortalEntry,
  DiscussPortalStoreValues,
} from './lib/portal-discuss';
export {
  DISCUSS_COUNTER_MODEL,
  DISCUSS_COUNTER_PERMISSION,
  DISCUSS_PORTAL_ENTRY,
  DISCUSS_PORTAL_ENTRY_XMLID,
  DISCUSS_PORTAL_PATH,
  applyDiscussPortalEntryVisibility,
  discussChannelPath,
  discussCounterSpec,
  discussPortalChannelPath,
  discussPortalHistoryPath,
  discussPortalStoreValues,
  isDiscussPortalCounter,
  isDiscussPortalEntryVisible,
  resolvePortalDiscussInviteUrls,
  shouldShowCounterAsBadge,
} from './lib/portal-discuss';
