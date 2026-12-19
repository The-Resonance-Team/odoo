// Pure ports of the event.event website configuration, visibility, time and
// SEO path values.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _compute_event_share_url     :106-110
//   _fetch_is_participating_events :126-159
//   _compute_is_visible_on_website :162-173
//   _search_is_visible_on_website  :175-183
//   _compute_event_register_url  :185-188
//   _compute_website_menu        :190-198
//   _compute_community_menu      :200-205
//   _compute_website_menu_data   :207-213
//   _compute_time_data           :215-230
//   _compute_website_url         :232-241
//   _check_website_id            :243-250
//   _track_log_get_default_subtype :479-489
// The ORM, context, searches and writes stay in the caller; one record is one
// value here and the caller loops.

import { andDomain, orDomain, TRUE_DOMAIN, type Domain } from './domain';
import { utcCalendarDate } from './time-zone';
import { urlJoin } from './urls';

// ---------------------------------------------------------------- visibility

export type WebsiteVisibility = 'public' | 'link' | 'logged_users';

export interface VisibleOnWebsiteValues {
  readonly websiteVisibility: WebsiteVisibility;
  readonly isParticipating: boolean;
  readonly isPublicUser: boolean;
}

/**
 * `_compute_is_visible_on_website` (:162-173): public events are visible to
 * everyone; otherwise participating visitors and, for logged users, events
 * restricted to logged users.
 */
export function computeIsVisibleOnWebsite(values: VisibleOnWebsiteValues): boolean {
  if (values.websiteVisibility === 'public' || values.isParticipating) {
    return true;
  }
  return !values.isPublicUser && values.websiteVisibility === 'logged_users';
}

/**
 * `_search_is_visible_on_website` (:175-183): participating events or the
 * visibilities the current user may see. Null is Odoo's NotImplemented.
 */
export function searchIsVisibleOnWebsite(operator: string, isPublicUser: boolean): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  const visibility: string[] = ['public'];
  if (!isPublicUser) {
    visibility.push('logged_users');
  }
  return ['|', ['is_participating', '=', true], ['website_visibility', 'in', visibility]];
}

export interface ParticipationDomainInput {
  readonly isPublicUser: boolean;
  readonly hasVisitor: boolean;
  readonly visitorId?: bigint | null;
  /** `current_visitor.partner_id`, used instead of the user partner. */
  readonly visitorPartnerId?: bigint | null;
  /** `env.user.partner_id`, when the user has one. */
  readonly partnerId?: bigint | null;
  readonly eventIds?: readonly bigint[];
}

/**
 * `_fetch_is_participating_events` (:126-159), the search domain only: the
 * public without a visitor has no information (null), open and done
 * registrations count, and the registration matches the visitor or its
 * partner. Note Odoo's Domain.TRUE | X is TRUE, so a logged user without a
 * visitor matches every registration of the event.
 */
export function buildParticipationDomain(input: ParticipationDomainInput): Domain | null {
  if (input.isPublicUser && !input.hasVisitor) {
    return null;
  }
  let base: Domain = [['state', 'in', ['open', 'done']]];
  if (input.eventIds && input.eventIds.length > 0) {
    base = andDomain([['event_id', 'in', input.eventIds]], base);
  }
  let visitorDomain: Domain = TRUE_DOMAIN;
  let partnerId = input.partnerId ?? null;
  if (input.hasVisitor) {
    visitorDomain = [['visitor_id', '=', input.visitorId ?? null]];
    partnerId = input.visitorPartnerId ?? null;
  }
  if (partnerId) {
    visitorDomain = orDomain(visitorDomain, [['partner_id', '=', partnerId]]);
  }
  return andDomain(visitorDomain, base);
}

export interface IsParticipatingInput {
  readonly eventIds: readonly bigint[];
  /** Event ids returned by the registration grouping. */
  readonly participatingEventIds: readonly bigint[];
}

/** `_compute_is_participating` (:113-117): the flag per event, in event order. */
export function computeIsParticipating(input: IsParticipatingInput): Map<bigint, boolean> {
  const participating = new Set(input.participatingEventIds);
  return new Map(input.eventIds.map((id) => [id, participating.has(id)]));
}

/** `_search_is_participating` (:119-123); null is Odoo's NotImplemented. */
export function searchIsParticipating(
  operator: string,
  participatingEventIds: readonly bigint[],
): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  return [['id', 'in', participatingEventIds]];
}

// ---------------------------------------------------------------- menus
export interface WebsiteMenuValues {
  readonly eventTypeId: bigint | null;
  readonly originEventTypeId: bigint | null;
  readonly websiteMenu: boolean;
  readonly eventTypeWebsiteMenu: boolean;
}

/**
 * `_compute_website_menu` (:190-198): a type change copies the type flag,
 * otherwise a false value stays false and a true one is kept.
 */
export function computeWebsiteMenu(values: WebsiteMenuValues): boolean {
  if (values.eventTypeId && values.eventTypeId !== values.originEventTypeId) {
    return values.eventTypeWebsiteMenu;
  }
  return Boolean(values.websiteMenu);
}

/** `_compute_community_menu` (:200-205): always false in this module. */
export function computeCommunityMenu(): boolean {
  return false;
}

export interface WebsiteMenuData {
  readonly introductionMenu: boolean;
  readonly registerMenu: boolean;
}

/** `_compute_website_menu_data` (:207-213): both flags follow website_menu. */
export function computeWebsiteMenuData(websiteMenu: boolean): WebsiteMenuData {
  return { introductionMenu: Boolean(websiteMenu), registerMenu: Boolean(websiteMenu) };
}

// ---------------------------------------------------------------- time
export interface TimeDataValues {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  readonly now: Date;
}

export interface TimeData {
  readonly isOngoing: boolean;
  readonly isDone: boolean;
  readonly startToday: boolean;
  readonly startRemaining: number;
}

/**
 * `_compute_time_data` (:215-230): the ongoing window includes both bounds,
 * done is past the end, start today compares UTC calendar days and the
 * remaining minutes truncate toward zero.
 */
export function computeTimeData(values: TimeDataValues): TimeData {
  const now = new Date(Math.floor(values.now.getTime() / 1000) * 1000);
  const remainingMs = values.dateBegin.getTime() - now.getTime();
  return {
    isOngoing: values.dateBegin <= now && now <= values.dateEnd,
    isDone: now > values.dateEnd,
    startToday: utcCalendarDate(values.dateBegin) === utcCalendarDate(now),
    startRemaining: remainingMs >= 0 ? Math.trunc(remainingMs / 60_000) : 0,
  };
}

// ---------------------------------------------------------------- urls
export interface WebsiteUrlValues {
  readonly id: bigint | number | null;
  /** `ir.http._slug(event)`. */
  readonly slug: string;
}

/**
 * `_compute_website_url` (:232-241): '/event/<slug>' for a saved event, the
 * located mixin's '#' otherwise (an onchange on an unsaved record).
 */
export function computeWebsiteUrl(values: WebsiteUrlValues): string {
  return values.id ? '/event/' + values.slug : '#';
}

export interface EventRegisterUrlValues {
  readonly baseUrl: string;
  readonly websiteUrl: string;
}

/** `_compute_event_register_url` (:185-188): the event page /register link. */
export function computeEventRegisterUrl(values: EventRegisterUrlValues): string {
  return urlJoin(values.baseUrl, values.websiteUrl + '/register');
}

export interface EventShareUrlValues {
  readonly eventUrl: string | null;
  readonly baseUrl: string;
  readonly websiteUrl: string;
}

/**
 * `_compute_event_share_url` (:106-110): the event URL, falling back on the
 * website URL joined to the base.
 */
export function computeEventShareUrl(values: EventShareUrlValues): string {
  return values.eventUrl || urlJoin(values.baseUrl, values.websiteUrl);
}

export interface WebsiteIdCheckValues {
  readonly websiteCompanyId: bigint | null;
  readonly eventCompanyId: bigint;
}

/**
 * `_check_website_id` (:243-250): the ValidationError message, or null when
 * the website belongs to the event company.
 */
export function checkWebsiteId(values: WebsiteIdCheckValues): string | null {
  if (values.websiteCompanyId && values.websiteCompanyId !== values.eventCompanyId) {
    return 'The website must be from the same company as the event.';
  }
  return null;
}

// ---------------------------------------------------------------- tracking
export type TrackingSubtype =
  | 'website_event.mt_event_scheduled'
  | 'website_event.mt_event_unscheduled'
  | 'website_event.mt_event_published'
  | 'website_event.mt_event_unpublished'
  | null;

export interface TrackingSubtypeValues {
  readonly changedFields: readonly string[];
  readonly publishOn: Date | null;
  readonly isPublished: boolean;
}

/**
 * `_track_log_get_default_subtype` (:479-489): scheduling wins over
 * publication; null means the parent subtype.
 */
export function selectTrackingSubtype(values: TrackingSubtypeValues): TrackingSubtype {
  const changed = new Set(values.changedFields);
  if (changed.has('publish_on')) {
    return values.publishOn
      ? 'website_event.mt_event_scheduled'
      : 'website_event.mt_event_unscheduled';
  }
  if (changed.has('is_published') || changed.has('website_published')) {
    return values.isPublished
      ? 'website_event.mt_event_published'
      : 'website_event.mt_event_unpublished';
  }
  return null;
}
