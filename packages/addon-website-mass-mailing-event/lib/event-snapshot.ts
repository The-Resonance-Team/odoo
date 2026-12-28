// Pure ports of the website_mass_mailing_event addon decisions.
// Source: odoo-old/addons/website_mass_mailing_event/ (pinned 67611077d3ee)
//   __manifest__.py                                   (depends, auto_install, assets)
//   static/src/builder/options/event_snapshot_snippet_info.js
//     eventSnapshotSnippetInfo                         :12-70
//     getEventCoverUrl                                  :8-15
//     getAddressData                                    :17-45
//     additionalRenderingContext                        :47-69
//   static/src/snippets/s_event_snapshot.xml           (snippet defaults, register link)
//   static/src/snippets/snippet_categories.xml         (event_address_template)
//
// The ORM reads (res.partner/res.country/res.country.state), QWeb rendering,
// the mass_mailing builder/record-snapshot runtime, JS date localization and
// asset bundling are not ported; docs/diff/website-mass-mailing-event.md maps
// every item to ported, gap or out of scope.

/** Odoo addon dependencies (__manifest__.py: depends). */
export const ADDON_DEPENDS = ['mass_mailing', 'website_event'] as const;

/** __manifest__.py: auto_install is True. */
export const ADDON_AUTO_INSTALL = true;

/** The mass_mailing builder asset bundle this addon extends. */
export const MASS_MAILING_BUILDER_ASSETS_BUNDLE = 'mass_mailing.assets_builder';

/** Asset globs registered in the builder bundle (__manifest__.py). */
export const MASS_MAILING_BUILDER_ASSET_GLOBS = [
  'website_mass_mailing_event/static/src/builder/**/*',
  'website_mass_mailing_event/static/src/snippets/**/*',
] as const;

/** The model the event snapshot reads from (snippet data-model / JS registry key). */
export const EVENT_SNAPSHOT_MODEL = 'event.event';

/** The translatable model label shown by the builder (event_snapshot_snippet_info.js:23). */
export const EVENT_SNAPSHOT_MODEL_DISPLAY_NAME = 'Event';

/**
 * Fields read from event.event for a snapshot (event_snapshot_snippet_info.js:12-19).
 * Order matches the Odoo source.
 */
export const EVENT_SNAPSHOT_FIELDS = [
  'display_name',
  'cover_properties',
  'date_begin',
  'date_tz',
  'address_id',
  'event_share_url',
] as const;

export type EventSnapshotField = (typeof EVENT_SNAPSHOT_FIELDS)[number];

/** Fragment keys supported by the event snapshot snippet (getSnippetName). */
export type EventSnapshotFragmentKey = 'columns' | 'card' | 'aside';

/** Template name selected for each fragment key (:25-34). */
export const EVENT_SNAPSHOT_FRAGMENT_TEMPLATES = {
  columns: 'website_mass_mailing_event.s_event_snapshot_columns_fragment',
  card: 'website_mass_mailing_event.s_event_snapshot_card_fragment',
  aside: 'website_mass_mailing_event.s_event_snapshot_aside_fragment',
} as const satisfies Record<EventSnapshotFragmentKey, string>;

/**
 * getSnippetName (:25-34): the QWeb template for a fragment key, or undefined
 * for an unknown key (the Odoo switch falls through with no return).
 */
export function getEventSnapshotSnippetTemplate(
  fragmentKey: string,
): string | undefined {
  return (EVENT_SNAPSHOT_FRAGMENT_TEMPLATES as Record<string, string>)[fragmentKey];
}

/** Fallback cover when no background image can be extracted (:13). */
export const DEFAULT_EVENT_COVER_PLACEHOLDER = '/web/static/img/placeholder.png';

/**
 * Extract the URL from a CSS background-image value. Mirrors the Odoo html_editor
 * getBgImageURLFromURL contract used by getEventCoverUrl: a url(...) value yields
 * its inner URL (quotes stripped); "none"/empty yields null; any other non-empty
 * value is returned as-is.
 */
export function extractBackgroundImageUrl(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const match = /url\(\s*(['"]?)(.*?)\1\s*\)/.exec(value);
  if (match) {
    const url = match[2] ?? '';
    return url || null;
  }
  if (value === 'none') {
    return null;
  }
  return value;
}

/**
 * getEventCoverUrl (:8-15): parse cover_properties JSON, read its
 * background-image and return the extracted URL, or the placeholder when the
 * properties are missing/invalid or carry no usable image.
 */
export function getEventCoverUrl(coverProperties: string | null | undefined): string {
  if (!coverProperties) {
    return DEFAULT_EVENT_COVER_PLACEHOLDER;
  }
  let properties: Record<string, unknown>;
  try {
    properties = JSON.parse(coverProperties) as Record<string, unknown>;
  } catch {
    return DEFAULT_EVENT_COVER_PLACEHOLDER;
  }
  const background = properties['background-image'];
  const url = extractBackgroundImageUrl(typeof background === 'string' ? background : null);
  return url || DEFAULT_EVENT_COVER_PLACEHOLDER;
}

/** The address fields read by getAddressData (:17-25). */
export const EVENT_ADDRESS_FIELDS = ['city', 'country_id', 'state_id'] as const;
export const EVENT_COUNTRY_FIELDS = ['name', 'state_required'] as const;
export const EVENT_STATE_FIELDS = ['code'] as const;

export interface EventAddressCountry {
  /** res.country.name */
  readonly name: string;
  /** res.country.state_required; drives whether the state is shown. */
  readonly stateRequired: boolean;
}

export interface EventAddressState {
  /** res.country.state.code */
  readonly code: string;
}

export interface EventAddressData {
  /** res.partner.city (false/empty when unset). */
  readonly city: string | null | undefined;
  /** Loaded country, or null when the address has no country. */
  readonly country: EventAddressCountry | null;
  /** Loaded state, or null when the address has no state. */
  readonly state: EventAddressState | null;
}

/**
 * event_address_template (snippet_categories.xml): the display decision for an
 * event address. City is shown when truthy; a comma follows the city only when a
 * country is linked; the state code is shown (with a trailing comma) only when a
 * state exists AND the country exists AND the country requires a state; the
 * country name is shown when present.
 */
export function formatEventAddressParts(data: EventAddressData): string[] {
  const hasCity = Boolean(data.city);
  const hasState = Boolean(data.state && data.country && data.country.stateRequired);
  const parts: string[] = [];
  if (hasCity) {
    // City, followed by ", " when a country is also present (template: "city, ").
    parts.push(data.country ? `${data.city},` : String(data.city));
  }
  if (hasState && data.state) {
    // State code followed by a comma, as in the template.
    parts.push(`${data.state.code},`);
  }
  if (data.country) {
    parts.push(data.country.name);
  }
  return parts;
}

/** Join the formatted address parts with spaces (rendered text form). */
export function formatEventAddress(data: EventAddressData): string {
  return formatEventAddressParts(data).join(' ');
}

/**
 * The register link target used by the snapshot templates:
 * `{{record.event_share_url}}/register`.
 */
export function buildEventRegisterUrl(eventShareUrl: string): string {
  return `${eventShareUrl}/register`;
}

/** A mailing snippet contributed by this addon (s_event_snapshot.xml). */
export interface EventSnapshotSnippet {
  readonly snippetKey: 's_event_card' | 's_event_aside' | 's_event_columns';
  readonly name: string;
  readonly label: string;
  readonly group: 'website';
  readonly fragmentKey: EventSnapshotFragmentKey;
}

/** The three snippets registered after mass_mailing.s_coupon_code. */
export const EVENT_SNAPSHOT_SNIPPETS: readonly EventSnapshotSnippet[] = [
  {
    snippetKey: 's_event_card',
    name: 'Event Card',
    label: 'Auto-filled from Event',
    group: 'website',
    fragmentKey: 'card',
  },
  {
    snippetKey: 's_event_aside',
    name: 'Event Aside',
    label: 'Auto-filled from Event',
    group: 'website',
    fragmentKey: 'aside',
  },
  {
    snippetKey: 's_event_columns',
    name: 'Events List',
    label: 'Auto-filled from Event',
    group: 'website',
    fragmentKey: 'columns',
  },
] as const;

/** Placeholder record used by the snippet templates before an event is picked. */
export interface EventSnapshotPlaceholderRecord {
  readonly name: string;
  readonly displayName: string;
  readonly subtitle: string;
  readonly subtitle2: string;
  readonly eventShareUrl: string;
}

/** Default placeholder for the card/aside single-event snippets. */
export const DEFAULT_SINGLE_EVENT_PLACEHOLDER: EventSnapshotPlaceholderRecord = {
  name: 'Example Event',
  displayName: 'Pick an event to promote it.',
  subtitle: 'Click on this block and select your events in the right-hand menu.',
  subtitle2: 'Details will appear here.',
  eventShareUrl: '#',
};

/** Default placeholder builder for the columns snippet (two items, Example 1/2). */
export function defaultColumnsPlaceholder(index: 1 | 2): EventSnapshotPlaceholderRecord {
  return {
    name: `Example ${index}`,
    displayName: 'Pick an event to promote it.',
    subtitle: 'Click on this block and select your events in the right-hand menu.',
    subtitle2: 'Details will appear here.',
    eventShareUrl: '#',
  };
}
