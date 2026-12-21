// Pure ports of event.track search builders.
// Source: odoo-old/addons/website_event_track (pinned 67611077d3ee):
//   event.track._search_get_detail  models/event_track.py:502-531
//   _get_event_tracks_agenda_domain controllers/event_track.py:23-35
//   _get_event_tracks_domain       controllers/event_track.py:37-57
//   _get_search_tags               controllers/event_track.py:571-580
// The ORM search and the tag-existence filter are the caller's.
import type { Domain } from './domain';
import { andDomains } from './domain';

/**
 * `_get_event_tracks_agenda_domain` (controller :23-35): the event's tracks,
 * keeping published ones or those whose stage is visible in the agenda.
 */
export function getEventTracksAgendaDomain(eventId: number): Domain {
  return [
    '&',
    ['event_id', '=', eventId],
    '|',
    ['is_published', '=', true],
    ['stage_id.is_visible_in_agenda', '=', true],
  ];
}

/**
 * `_get_event_tracks_domain` (controller :37-57): the agenda domain, plus
 * published only when the user lacks the registration-desk group.
 */
export function getEventTracksDomain(input: {
  readonly eventId: number;
  readonly hasRegistrationDeskGroup: boolean;
}): Domain {
  const base = getEventTracksAgendaDomain(input.eventId);
  if (input.hasRegistrationDeskGroup) return base;
  return andDomains(base, [['is_published', '=', true]]);
}

export interface SearchMappingField {
  readonly name: string;
  readonly type: 'text';
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

export interface TrackSearchDetail {
  readonly model: 'event.track';
  readonly baseDomain: readonly Domain[];
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SearchMappingField>>;
  readonly icon: 'mic';
  readonly order: string;
  readonly groupName: string;
}

/**
 * `_search_get_detail` (:502-531): the search descriptor for the agenda of
 * one event. `group_name` is the translated 'Talks'; translations are not
 * ported.
 */
export function searchGetDetail(input: {
  readonly eventId: number;
  readonly order: string;
}): TrackSearchDetail {
  return {
    model: 'event.track',
    baseDomain: [getEventTracksAgendaDomain(input.eventId)],
    searchFields: ['name', 'partner_name'],
    fetchFields: ['name', 'website_url', 'partner_name', 'description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: { name: 'partner_name', type: 'text', html: true, match: true },
      description: { name: 'description', type: 'text', truncate: true, html: true, match: true },
    },
    icon: 'mic',
    order: input.order,
    groupName: 'Talks',
  };
}

/**
 * `_get_search_tags` (controller :571-580): the tag search is a literal list
 * of ids; malformed input means no tags. Only the parse is pure: Odoo then
 * searches the existing tags, which the caller does. Python literals that
 * are not JSON (tuples, single quotes) are a gap.
 */
export function parseSearchTags(tagSearch: string | null | undefined): number[] {
  if (!tagSearch) return [];
  try {
    const parsed: unknown = JSON.parse(tagSearch);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is number => Number.isInteger(id));
    }
    if (Number.isInteger(parsed)) return [parsed as number];
    return [];
  } catch {
    return [];
  }
}

export interface SearchTag {
  readonly id: number;
  readonly categoryId: number | null;
}

export interface SearchTagGroup {
  readonly categoryId: number | null;
  readonly tagIds: readonly number[];
}

/**
 * The grouping in `_event_tracks_get_values` (controller :109-124): tags are
 * ANDed across categories and ORed inside one, in first-seen category order.
 */
export function groupSearchTags(tags: readonly SearchTag[]): SearchTagGroup[] {
  const groups = new Map<number | null, number[]>();
  for (const tag of tags) {
    const ids = groups.get(tag.categoryId);
    if (ids) ids.push(tag.id);
    else groups.set(tag.categoryId, [tag.id]);
  }
  return [...groups].map(([categoryId, tagIds]) => ({ categoryId, tagIds }));
}

/** The `tag_ids in` leaves for the grouped tags, one per category. */
export function buildTagSearchDomain(groups: readonly SearchTagGroup[]): Domain[] {
  return groups.map((group): Domain => [['tag_ids', 'in', [...group.tagIds]]]);
}
