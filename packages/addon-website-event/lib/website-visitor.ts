// Pure ports of the website.visitor event extensions.
// Source: odoo-old/addons/website_event/models/website_visitor.py (pinned
// 67611077d3ee)
//   _compute_event_statistics      :34-39
//   _compute_display_name          :41-48
//   _compute_event_registration_count :50-57
//   _compute_email_phone           :59-68
//   _compute_event_registered_ids  :70-76
//   _search_event_registered_ids   :78-93
//   _inactive_visitors_domain       :95-97
//   _merge_visitor                 :99-106
// The searches, writes and read_group stay in the caller.

import { andDomain, type Domain } from './domain';

export interface VisitorRegistrationRef {
  readonly id: bigint;
  readonly name: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly eventId: bigint;
  readonly createDate: Date | null;
  readonly partnerId: bigint | null;
}

export interface VisitorDisplayNameInput {
  readonly partnerId: bigint | null;
  readonly registrations: readonly VisitorRegistrationRef[];
  /** The parent display name: the partner name or 'Website Visitor #<id>'. */
  readonly baseDisplayName: string;
}

/**
 * `_compute_display_name` (:41-48): an anonymous visitor with registrations
 * takes the name of its last registration, the one with the lowest id because
 * event.registration is ordered id desc.
 */
export function computeVisitorDisplayName(input: VisitorDisplayNameInput): string {
  if (input.partnerId || input.registrations.length === 0) {
    return input.baseDisplayName;
  }
  const last = input.registrations.reduce((lowest, registration) =>
    registration.id < lowest.id ? registration : lowest,
  );
  return last.name || input.baseDisplayName || '';
}

export interface VisitorStatisticsInput {
  readonly eventIds: readonly bigint[];
  readonly count: number;
}

export interface VisitorStatistics {
  readonly eventIds: readonly bigint[];
  readonly visitorEventCount: number;
}

/** `_compute_event_statistics` (:34-39): the tracked event ids and their count. */
export function computeEventStatistics(input: VisitorStatisticsInput): VisitorStatistics {
  return { eventIds: input.eventIds, visitorEventCount: input.count };
}

/**
 * `_compute_event_registration_count` (:50-57): the read_group count per
 * visitor, zero when absent.
 */
export function computeEventRegistrationCount(
  countsByVisitor: ReadonlyMap<bigint, number>,
  visitorIds: readonly bigint[],
): Map<bigint, number> {
  return new Map(visitorIds.map((id) => [id, countsByVisitor.get(id) ?? 0]));
}

export interface VisitorEmailPhoneInput {
  readonly email: string | null;
  readonly mobile: string | null;
  readonly registrations: readonly VisitorRegistrationRef[];
}

export interface VisitorEmailPhone {
  readonly email: string | null;
  readonly mobile: string | null;
}

/**
 * `_compute_email_phone` (:59-68): a missing email or mobile is taken from the
 * first registration (create date then id) that has one.
 */
export function computeEmailPhone(input: VisitorEmailPhoneInput): VisitorEmailPhone {
  const sorted = [...input.registrations].sort((left, right) => {
    const leftDate = left.createDate?.getTime() ?? 0;
    const rightDate = right.createDate?.getTime() ?? 0;
    if (leftDate !== rightDate) return leftDate - rightDate;
    return Number(left.id - right.id);
  });
  const email = input.email || sorted.find((registration) => registration.email)?.email || null;
  const mobile = input.mobile || sorted.find((registration) => registration.phone)?.phone || null;
  return { email, mobile };
}

/**
 * `_compute_event_registered_ids` (:70-76): the distinct events of the
 * visitor's registrations, ordered by id like an Odoo recordset.
 */
export function computeEventRegisteredIds(
  registrations: readonly VisitorRegistrationRef[],
): bigint[] {
  return [...new Set(registrations.map((registration) => registration.eventId))].sort(
    (left, right) => Number(left - right),
  );
}

/** The UserError raised by the unsupported visitor registration searches. */
export class UnsupportedVisitorSearchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedVisitorSearchError';
  }
}

/**
 * `_search_event_registered_ids` (:78-93): 'not in' and 'not any' are refused;
 * the domain is the visitor ids of the matching registrations, including
 * inactive visitors.
 */
export function searchEventRegisteredIds(
  operator: string,
  registrationVisitorIds: readonly bigint[],
): readonly (readonly [string, string, unknown])[] {
  if (operator === 'not in' || operator === 'not any') {
    throw new UnsupportedVisitorSearchError(
      "Unsupported 'Not In' operation on visitors registrations",
    );
  }
  return [['id', 'in', registrationVisitorIds]];
}

/**
 * `_inactive_visitors_domain` (:95-97): the parent domain AND a visitor
 * without event registration, so registered visitors are never cleaned up.
 */
export function inactiveVisitorsDomain(baseDomain: Domain): Domain {
  return andDomain(baseDomain, [['event_registration_ids', '=', false]]);
}

export interface VisitorMergePlanInput {
  readonly registrations: readonly { readonly id: bigint; readonly partnerId: bigint | null }[];
  readonly targetVisitorId: bigint;
  readonly targetPartnerId: bigint | null;
}

export interface VisitorMergePlan {
  readonly registrationUpdates: readonly {
    readonly id: bigint;
    readonly visitorId: bigint;
    readonly partnerId: bigint | null;
  }[];
}

/**
 * `_merge_visitor` (:99-106): relink every registration to the target visitor
 * and give the partner-less ones the target partner.
 */
export function planVisitorMerge(input: VisitorMergePlanInput): VisitorMergePlan {
  return {
    registrationUpdates: input.registrations.map((registration) => ({
      id: registration.id,
      visitorId: input.targetVisitorId,
      partnerId: registration.partnerId ?? input.targetPartnerId,
    })),
  };
}
