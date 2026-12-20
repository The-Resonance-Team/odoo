// Pure ports of event.track url computes.
// Source: odoo-old/addons/website_event_track (pinned 67611077d3ee):
//   event_track.py: _compute_website_url :178-183
//                   _compute_website_image_url :316-321
//   event_track_location.py: _compute_location_display_url :13-27
// The website image_url helper and the super website url are the caller's.

/**
 * `_compute_website_url` (:178-183): with a saved track the url is
 * `/event/<event slug>/track/<track slug>`; otherwise the value computed by
 * the super mixin (`current`) is kept.
 */
export function computeTrackWebsiteUrl(input: {
  readonly trackId: number | null;
  readonly eventSlug: string;
  readonly trackSlug: string;
  readonly current: string;
}): string {
  if (!input.trackId) return input.current;
  return `/event/${input.eventSlug}/track/${input.trackSlug}`;
}

/**
 * `_compute_website_image_url` (:316-321): the website image url when set,
 * otherwise a default image chosen by the track id parity.
 */
export function computeWebsiteImageUrl(input: {
  readonly websiteImageUrl: string | null;
  readonly trackId: number;
}): string {
  if (input.websiteImageUrl) return input.websiteImageUrl;
  return `/website_event_track/static/src/img/event_track_default_${input.trackId % 2}.jpeg`;
}

/**
 * `_compute_location_display_url` (event_track_location.py:13-27): only in an
 * event.event context with an active id, and only for a saved location:
 * `/event/<event id>/location-display/<location id>`.
 */
export function computeLocationDisplayUrl(input: {
  readonly activeModel: string | null;
  readonly activeId: number | null;
  readonly locationId: number | null;
}): string | null {
  const eventId = input.activeModel === 'event.event' ? input.activeId : null;
  if (!eventId) return null;
  if (!input.locationId) return null;
  return `/event/${eventId}/location-display/${input.locationId}`;
}
