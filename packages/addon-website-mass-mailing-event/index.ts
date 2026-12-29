// Public entry point: pure ports of Odoo 20 website_mass_mailing_event
// decisions. Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-mass-mailing-event.md maps every item to ported, gap or
// out of scope. The ORM reads, QWeb rendering, mass_mailing builder runtime,
// JS localization/date formatting and asset bundling are not ported.

export type {
  EventAddressCountry,
  EventAddressData,
  EventAddressState,
  EventSnapshotField,
  EventSnapshotFragmentKey,
  EventSnapshotPlaceholderRecord,
  EventSnapshotSnippet,
} from './lib/event-snapshot';

export {
  ADDON_AUTO_INSTALL,
  ADDON_DEPENDS,
  buildEventRegisterUrl,
  DEFAULT_EVENT_COVER_PLACEHOLDER,
  DEFAULT_SINGLE_EVENT_PLACEHOLDER,
  defaultColumnsPlaceholder,
  EVENT_ADDRESS_FIELDS,
  EVENT_COUNTRY_FIELDS,
  EVENT_SNAPSHOT_FIELDS,
  EVENT_SNAPSHOT_FRAGMENT_TEMPLATES,
  EVENT_SNAPSHOT_MODEL,
  EVENT_SNAPSHOT_MODEL_DISPLAY_NAME,
  EVENT_SNAPSHOT_SNIPPETS,
  EVENT_STATE_FIELDS,
  extractBackgroundImageUrl,
  formatEventAddress,
  formatEventAddressParts,
  getEventCoverUrl,
  getEventSnapshotSnippetTemplate,
  MASS_MAILING_BUILDER_ASSET_GLOBS,
  MASS_MAILING_BUILDER_ASSETS_BUNDLE,
} from './lib/event-snapshot';
