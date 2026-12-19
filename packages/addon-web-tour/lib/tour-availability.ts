// Which user sees and consumes which onboarding tour, and the search
// domains that select them.
// Sources: odoo-old/addons/web_tour/models/tour.py (pinned 67611077d3ee):
// consume (:30-36), get_current_tour (:38-42), get_tour_json_by_name (:44-47);
// models/res_users.py: _compute_tour_enabled (:9-13) and
// switch_tour_enabled (:15-18); models/ir_http.py: session_info (:7-11).
// The searches, the many2many link and the writes are the caller's.

/** One Odoo domain leaf, `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain, implicitly ANDed left to right. */
export type Domain = readonly DomainLeaf[];

/** The `res.users` facts these decisions read. */
export interface TourUser {
  readonly tourEnabled?: boolean | null;
  readonly isInternal?: boolean;
  readonly isAdmin?: boolean;
}

/** The domain of `get_current_tour` (`tour.py:41`). */
export function toursToRunDomain(userId: number): Domain {
  return [
    ['custom', '=', false],
    ['user_consumed_ids', 'not in', userId],
  ];
}

/** The domain of `get_tour_json_by_name` (`tour.py:46`). */
export function tourByNameDomain(name: string): Domain {
  return [['name', '=', name]];
}

/**
 * `self.env.user and self.env.user.tour_enabled and self.env.user._is_internal()`
 * (`tour.py:40`): the guard of `get_current_tour`.
 */
export function isCurrentTourEligible(user: TourUser | null | undefined): boolean {
  return Boolean(user && user.tourEnabled && user.isInternal);
}

/** `self.env.user and self.env.user._is_internal()` (`tour.py:32`). */
export function canConsumeTour(user: TourUser | null | undefined): boolean {
  return Boolean(user && user.isInternal);
}

export interface TourEnabledInput {
  /** `user._is_admin()`. */
  readonly isAdmin: boolean;
  /** `demo_modules_count`: installed modules with demo data. */
  readonly demoModulesCount: number;
  /** Whether `modules.module.current_test` is non-empty. */
  readonly currentTest: boolean;
}

/**
 * `_compute_tour_enabled` (`res_users.py:9-13`):
 * `user._is_admin() and demo_modules_count == 0 and not modules.module.current_test`.
 * The demo-module search is the caller's.
 */
export function computeTourEnabled(input: TourEnabledInput): boolean {
  return input.isAdmin && input.demoModulesCount === 0 && !input.currentTest;
}

/**
 * The link decision of `consume` (`tour.py:32-35`): an internal user links to
 * the found tour; the search and the `Command.link` write are the caller's.
 */
export function consumeTour(user: TourUser | null | undefined, tourFound: boolean): boolean {
  return canConsumeTour(user) && tourFound;
}

/** `bool(tours_to_run[:1]) and tours_to_run[:1]._get_tour_json()` (`tour.py:42`). */
export function firstTourJson<T>(tours: readonly T[]): T | false {
  return tours[0] ?? false;
}

/**
 * `get_current_tour` (`tour.py:38-42`): null (Odoo None) when the user is not
 * eligible, false (Odoo False) when no tour remains, otherwise the first
 * tour's JSON. The search with `toursToRunDomain` is the caller's.
 */
export function getCurrentTour<T>(input: {
  readonly user: TourUser | null | undefined;
  readonly tours: readonly T[];
}): T | false | null {
  if (!isCurrentTourEligible(input.user)) {
    return null;
  }
  return firstTourJson(input.tours);
}

/**
 * The two keys `session_info` adds (`ir_http.py:7-11`), to merge into the
 * session info the caller builds.
 */
export function sessionInfoTours<T>(input: {
  readonly tourEnabled: boolean;
  readonly currentTour: T | false | null;
}): { readonly tour_enabled: boolean; readonly current_tour: T | false | null } {
  return { tour_enabled: input.tourEnabled, current_tour: input.currentTour };
}
