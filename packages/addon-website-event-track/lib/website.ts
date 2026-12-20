// Pure ports of website_event_track extensions on website.
// Source: odoo-old/addons/website_event_track (pinned 67611077d3ee):
//   models/website.py: _compute_events_app_name :26-30
//                      _check_events_app_name :32-36
//                      _search_get_details :58-62
//   controllers/webmanifest.py: webmanifest :15-41
// Image processing (app_icon) is out of scope.

export class EventsAppNameError extends Error {
  constructor() {
    super('"Events App Name" field is required.');
    this.name = 'EventsAppNameError';
  }
}

/** `_compute_events_app_name` (website.py:26-30): a default of "<name> Events". */
export function computeEventsAppName(input: {
  readonly name: string;
  readonly eventsAppName: string | null;
}): string {
  return input.eventsAppName || `${input.name} Events`;
}

/** `_check_events_app_name` (website.py:32-36): the name is required. */
export function checkEventsAppName(eventsAppName: string | null | undefined): void {
  if (!eventsAppName) throw new EventsAppNameError();
}

/**
 * `_search_get_details` (website.py:58-62): the track search detail is added
 * only for the 'track' search type, after the existing details.
 */
export function appendTrackSearchDetail<T>(input: {
  readonly searchType: string;
  readonly details: readonly T[];
  readonly trackDetail: T;
}): T[] {
  if (input.searchType !== 'track') return [...input.details];
  return [...input.details, input.trackDetail];
}

export const WEBMANIFEST_ICON_SIZES = ['192x192', '512x512'] as const;

export interface WebmanifestIcon {
  readonly src: string;
  readonly sizes: string;
  readonly type: 'image/png';
}

export interface Webmanifest {
  readonly name: string;
  readonly short_name: string;
  readonly description: string;
  readonly scope: string;
  readonly start_url: string;
  readonly display: 'standalone';
  readonly background_color: '#ffffff';
  readonly theme_color: '#875A7B';
  readonly icons: readonly WebmanifestIcon[];
}

/**
 * `webmanifest` (webmanifest.py:15-41): the PWA metadata. The company name
 * appears in the description, the event url is both scope and start url, and
 * one PNG icon per size is built from the website app icon.
 */
export function buildWebmanifest(input: {
  readonly eventsAppName: string;
  readonly companyName: string;
  readonly eventUrl: string;
  readonly appIconUrl: (size: string) => string;
}): Webmanifest {
  return {
    name: input.eventsAppName,
    short_name: input.eventsAppName,
    description: `${input.companyName} Online Events Application`,
    scope: input.eventUrl,
    start_url: input.eventUrl,
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#875A7B',
    icons: WEBMANIFEST_ICON_SIZES.map((size) => ({
      src: input.appIconUrl(size),
      sizes: size,
      type: 'image/png',
    })),
  };
}
