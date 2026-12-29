// Pure decisions of the hr_gamification employee form patch.
// Source: odoo-old/addons/hr_gamification/static/src/form_view.js (pinned
// 67611077d3ee) :9-28
// DOM lookups, clicks, timers and class changes stay with the caller.

/** The form record context, possibly wrapped in `params`. */
export interface FormViewRecordContext {
  readonly params?: Readonly<Record<string, unknown>> | null;
  readonly open_badges_tab?: boolean;
  readonly user_badge_id?: number;
  readonly [key: string]: unknown;
}

/** `record.context?.params || record.context` (:11). */
export function getFormViewContextParams(
  context: FormViewRecordContext | null | undefined,
): Record<string, unknown> | null {
  if (!context) return null;
  return context.params || context;
}

export interface OpenBadgesTabValues {
  /** The context after `getFormViewContextParams`. */
  readonly context: Record<string, unknown> | null;
  /** `record.resModel`. */
  readonly resModel: string;
}

/** `context?.open_badges_tab && record.resModel === "hr.employee.public"` (:12). */
export function shouldOpenBadgesTab(values: OpenBadgesTabValues): boolean {
  return Boolean(values.context?.open_badges_tab) && values.resModel === 'hr.employee.public';
}

/** The tab the patch clicks (:13). */
export const BADGES_TAB_NAME = 'received_badges';

/** One badge row of `record.data.badge_ids.records`. */
export interface BadgeRecord {
  readonly id: number;
  readonly resId: number;
}

/** `badges.find(badge => badge.resId === context.user_badge_id)` (:17-18). */
export function findBadgeToHighlight(
  badges: readonly BadgeRecord[],
  userBadgeId: unknown,
): BadgeRecord | null {
  return badges.find((badge) => badge.resId === userBadgeId) ?? null;
}

/** `[data-id="${badgeToHighlight.id}"]` (:21). */
export function getBadgeDomSelector(badgeId: number): string {
  return `[data-id="${badgeId}"]`;
}

/** The classes added on highlight (:24). */
export const BADGE_HIGHLIGHT_CLASSES = ['user-badge', 'user-badge-lift'] as const;

/** The class removed after the lift delay (:26). */
export const BADGE_HIGHLIGHT_LIFT_CLASS = 'user-badge-lift';

/** The lift removal delay (:27). */
export const BADGE_HIGHLIGHT_LIFT_DURATION_MS = 2000;

/** The delay before reading the badges (:28). */
export const BADGES_TAB_OPEN_DELAY_MS = 100;
