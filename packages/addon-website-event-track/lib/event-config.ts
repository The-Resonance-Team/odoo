// Pure ports of website_event_track extensions on event.event and event.type.
// Source: odoo-old/addons/website_event_track/models (pinned 67611077d3ee):
//   event_event.py: _compute_track_count :32-36
//                  _compute_website_track :38-48
//                  _compute_website_track_proposal :50-58
//                  _compute_tracks_tag_ids :60-66
//                  _has_published_track :78-80
//                  _prepare_jsonld_vals :82-102
//   event_type.py:  _compute_website_track_menu_data :17-22
// The caller keeps the ORM writes and the `_origin` values.

/**
 * `event.track.tag._default_color` (event_track_tag.py:14-15): a random color
 * index from 1 to 11. The random source is the caller's.
 */
export function defaultTrackTagColor(randomInt: (min: number, max: number) => number): number {
  return randomInt(1, 11);
}

export interface TrackCountInput {
  readonly eventIds: readonly number[];
  readonly tracks: readonly { readonly eventId: number; readonly stageIsCancel: boolean }[];
}

/** `_compute_track_count` (:32-36): non-cancelled tracks per event, 0 default. */
export function computeTrackCount({ eventIds, tracks }: TrackCountInput): Record<number, number> {
  const result: Record<number, number> = {};
  for (const eventId of eventIds) result[eventId] = 0;
  for (const track of tracks) {
    if (track.stageIsCancel || !(track.eventId in result)) continue;
    result[track.eventId] += 1;
  }
  return result;
}

export interface WebsiteTrackInput {
  readonly eventTypeId: number | null;
  readonly originEventTypeId: number | null;
  readonly eventTypeWebsiteTrack: boolean;
  readonly websiteMenu: boolean;
  readonly originWebsiteMenu: boolean;
  readonly websiteTrack: boolean;
}

/**
 * `_compute_website_track` (:38-48): a changed event type propagates its
 * flag; otherwise an enabled menu turns the flag on (when the menu changed or
 * the flag is off) and a disabled menu turns it off. `undefined` is Odoo's
 * branch that assigns nothing, so the caller keeps the value.
 */
export function computeWebsiteTrack(input: WebsiteTrackInput): boolean | undefined {
  const {
    eventTypeId,
    originEventTypeId,
    eventTypeWebsiteTrack,
    websiteMenu,
    originWebsiteMenu,
    websiteTrack,
  } = input;
  if (eventTypeId && eventTypeId !== originEventTypeId) return eventTypeWebsiteTrack;
  if (websiteMenu && (websiteMenu !== originWebsiteMenu || !websiteTrack)) return true;
  if (!websiteMenu) return false;
  return undefined;
}

export interface WebsiteTrackProposalInput {
  readonly eventTypeId: number | null;
  readonly originEventTypeId: number | null;
  readonly eventTypeWebsiteTrackProposal: boolean;
  readonly websiteTrack: boolean;
  readonly originWebsiteTrack: boolean;
  readonly websiteTrackProposal: boolean;
}

/**
 * `_compute_website_track_proposal` (:50-58): a changed event type
 * propagates its flag; otherwise the proposal follows the track flag when
 * that changed, when tracks are off, or when proposals are off.
 */
export function computeWebsiteTrackProposal(input: WebsiteTrackProposalInput): boolean | undefined {
  const {
    eventTypeId,
    originEventTypeId,
    eventTypeWebsiteTrackProposal,
    websiteTrack,
    originWebsiteTrack,
    websiteTrackProposal,
  } = input;
  if (eventTypeId && eventTypeId !== originEventTypeId) return eventTypeWebsiteTrackProposal;
  if (websiteTrack !== originWebsiteTrack || !websiteTrack || !websiteTrackProposal)
    return websiteTrack;
  return undefined;
}

export interface TrackTag {
  readonly id: number;
  readonly color: number;
}

/**
 * `_compute_tracks_tag_ids` (:60-66): the distinct tags of the event's tracks,
 * dropping colorless ones (they are not available on the website).
 */
export function computeTracksTagIds(
  tracks: readonly { readonly tags: readonly TrackTag[] }[],
): number[] {
  const seen = new Map<number, TrackTag>();
  for (const track of tracks) {
    for (const tag of track.tags) if (!seen.has(tag.id)) seen.set(tag.id, tag);
  }
  return [...seen.values()].filter((tag) => tag.color !== 0).map((tag) => tag.id);
}

/** `_has_published_track` (:78-80): whether any track is published. */
export function hasPublishedTrack(tracks: readonly { readonly isPublished: boolean }[]): boolean {
  return tracks.some((track) => track.isPublished);
}

export interface PerformerTrack {
  readonly isPublished: boolean;
  readonly partnerName: string | null;
  readonly partnerIsCompany: boolean;
}

export interface JsonldPerformer {
  readonly '@type': 'Organization' | 'Person';
  readonly name: string;
}

/**
 * `_prepare_jsonld_vals` (:82-102) performer part: published tracks with a
 * speaker name, deduplicated by name in first-seen order (a later duplicate
 * updates the type, as in a Python dict).
 */
export function prepareJsonldPerformers(tracks: readonly PerformerTrack[]): JsonldPerformer[] {
  const performers = new Map<string, 'Organization' | 'Person'>();
  for (const track of tracks) {
    if (track.isPublished && track.partnerName) {
      performers.set(track.partnerName, track.partnerIsCompany ? 'Organization' : 'Person');
    }
  }
  return [...performers].map(([name, type]) => ({ '@type': type, name }));
}

/** `_compute_website_track_menu_data` (event_type.py:17-22): both flags follow the menu. */
export function computeWebsiteTrackMenuData(websiteMenu: boolean): {
  readonly websiteTrack: boolean;
  readonly websiteTrackProposal: boolean;
} {
  return { websiteTrack: websiteMenu, websiteTrackProposal: websiteMenu };
}
