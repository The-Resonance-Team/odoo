// Pure pos.config decisions: defaults, write transitions, constraints, routes,
// dynamic QR eligibility, payment-method and kiosk/session helpers.
// Sources: odoo-old/addons/pos_self_order/models/pos_config.py.
// Storage, qrcode/zip generation, bus notify, onboarding writes and ORM searches
// stay with the caller.

import { POS_CONFIG_KIOSK_RELOAD_FIELDS } from './fields';
import { SelfOrderUserError } from './errors';
import {
  DEFAULTS,
  SELF_ORDERING_MODE_SELECTION,
  SELF_ORDERING_PAY_AFTER_SELECTION,
  SELF_ORDERING_SERVICE_MODE_SELECTION,
} from './selections';
import type { SelfOrderingMode, SelfOrderingServiceMode } from './selections';

export function selfOrderingPayAfterSelection(isEnterprise = true): readonly {
  readonly value: 'meal' | 'each';
  readonly label: string;
}[] {
  return [
    { value: 'meal', label: SELF_ORDERING_PAY_AFTER_SELECTION.meal },
    {
      value: 'each',
      label: isEnterprise
        ? SELF_ORDERING_PAY_AFTER_SELECTION.each
        : `${SELF_ORDERING_PAY_AFTER_SELECTION.each} (require Odoo Enterprise)`,
    },
  ];
}

export function selfOrderingModeSelection(): readonly {
  readonly value: SelfOrderingMode;
  readonly label: string;
}[] {
  return Object.entries(SELF_ORDERING_MODE_SELECTION).map(([value, label]) => ({
    value: value as SelfOrderingMode,
    label: String(label),
  }));
}

export function selfOrderingServiceModeSelection(): readonly {
  readonly value: SelfOrderingServiceMode;
  readonly label: string;
}[] {
  return Object.entries(SELF_ORDERING_SERVICE_MODE_SELECTION).map(([value, label]) => ({
    value: value as SelfOrderingServiceMode,
    label: String(label),
  }));
}

export function defaultSelfOrderingMode(): SelfOrderingMode {
  return DEFAULTS.selfOrderingMode;
}
export function defaultSelfOrderingServiceMode(): SelfOrderingServiceMode {
  return DEFAULTS.selfOrderingServiceMode;
}
export function defaultSelfOrderingPayAfter(): 'meal' | 'each' {
  return DEFAULTS.selfOrderingPayAfter;
}

export interface SelfOrderingUserCandidate {
  readonly companyId?: number | false | null;
  readonly companyIds: readonly number[];
  readonly isPosManager: boolean;
}

export function isDefaultUserCandidate(
  user: SelfOrderingUserCandidate,
  companyId: number,
): boolean {
  return user.companyIds.includes(companyId) || !user.companyId;
}

/** `_self_order_default_user` (:22-27): first company candidate who is a POS manager. */
export function selectSelfOrderDefaultUser(
  users: readonly SelfOrderingUserCandidate[],
  companyId: number,
): number | null {
  const found = users.find((user) => isDefaultUserCandidate(user, companyId) && user.isPosManager);
  return found ? users.indexOf(found) : null;
}

/** `_compute_self_order` (:238-242): non-restaurant configs cannot stay mobile/consultation. */
export function computeSelfOrderingMode(input: {
  readonly modulePosRestaurant: boolean;
  readonly selfOrderingMode: SelfOrderingMode;
}): SelfOrderingMode {
  if (!input.modulePosRestaurant && input.selfOrderingMode !== 'kiosk') return 'nothing';
  return input.selfOrderingMode;
}

/** `_compute_status` (:426-428): active exactly when a current session exists. */
export function computeSelfOrderingStatus(hasCurrentSession: boolean): 'active' | 'inactive' {
  return hasCurrentSession ? 'active' : 'inactive';
}

/** `_check_default_user` constraint (:250-260). */
export function checkSelfOrderingDefaultUser(input: {
  readonly mode: SelfOrderingMode;
  readonly hasUser: boolean;
  readonly isPosUser: boolean;
  readonly isPosManager: boolean;
}): void {
  if (input.mode === 'nothing') return;
  if (!input.hasUser || (!input.isPosUser && !input.isPosManager)) {
    throw new SelfOrderUserError('The Self-Order default user must be a POS user');
  }
}

export interface SelfOrderingWriteState {
  readonly modulePosRestaurant: boolean;
  readonly selfOrderingMode: SelfOrderingMode;
  readonly selfOrderingServiceMode: SelfOrderingServiceMode;
  readonly selfOrderingPayAfter: 'meal' | 'each';
}

export type SelfOrderingWriteVals = Partial<{
  self_ordering_mode: SelfOrderingMode;
  self_ordering_service_mode: SelfOrderingServiceMode;
  self_ordering_pay_after: 'meal' | 'each';
  module_pos_restaurant: boolean;
  pos_self_ordering_mode: SelfOrderingMode;
  pos_self_ordering_service_mode: SelfOrderingServiceMode;
}>;

/**
 * The `write` pay_after/service_mode adjustments (:169-207). Returns the vals the
 * write performs; storage, attachment publicisation and notifications stay out.
 */
export function applySelfOrderingWriteTransitions(
  record: SelfOrderingWriteState,
  vals: SelfOrderingWriteVals,
): SelfOrderingWriteVals {
  const next: SelfOrderingWriteVals = { ...vals };
  if (
    vals.self_ordering_mode === 'kiosk' ||
    (vals.pos_self_ordering_mode === 'mobile' && vals.pos_self_ordering_service_mode === 'counter')
  ) {
    next.self_ordering_pay_after = 'each';
  }
  if (
    !vals.module_pos_restaurant &&
    !record.modulePosRestaurant &&
    vals.self_ordering_mode === 'mobile'
  ) {
    next.self_ordering_pay_after = 'each';
  }
  const mode = vals.self_ordering_mode ?? record.selfOrderingMode;
  if (
    mode === 'mobile' &&
    (vals.self_ordering_service_mode === 'counter' ||
      (record.selfOrderingServiceMode === 'counter' &&
        !['table', 'dynamic_qr'].includes(vals.self_ordering_service_mode ?? '')))
  ) {
    next.self_ordering_pay_after = 'each';
  } else if (
    mode === 'mobile' &&
    (vals.self_ordering_service_mode === 'dynamic_qr' ||
      (record.selfOrderingServiceMode === 'dynamic_qr' &&
        !['table', 'counter'].includes(vals.self_ordering_service_mode ?? '')))
  ) {
    next.self_ordering_pay_after = 'meal';
  } else if (mode === 'mobile' && vals.self_ordering_pay_after === 'meal') {
    next.self_ordering_service_mode = 'table';
  }
  return next;
}

/** `_get_kiosk_reload_fields` (:216-226) plus the write test (:211-213). */
export function isKioskConfigReload(input: {
  readonly values: readonly string[];
  readonly mode: SelfOrderingMode;
  readonly hasActiveSession: boolean;
}): boolean {
  return (
    input.mode === 'kiosk' &&
    input.hasActiveSession &&
    input.values.some((field) => POS_CONFIG_KIOSK_RELOAD_FIELDS.has(field))
  );
}

export const SPLASH_IMAGE_NAMES = ['landing_01.jpg', 'landing_02.jpg', 'landing_03.jpg'] as const;
export const SPLASH_BACKGROUND = {
  name: 'background.jpg',
  type: 'url',
  url: '/pos_self_order/static/img/kiosk_background.jpg',
  res_model: 'pos.config',
} as const;

export function defaultSplashHomeCommands() {
  return SPLASH_IMAGE_NAMES.map(
    (imageName) =>
      [
        0,
        0,
        {
          name: imageName,
          type: 'url',
          url: `/pos_self_order/static/img/${imageName}`,
          res_model: 'pos.config',
        },
      ] as const,
  );
}

/** `_prepare_self_order_splash_screen` (:132-153). */
export function prepareSplashScreenVals<
  T extends {
    self_ordering_mode?: string;
    self_ordering_image_home_ids?: unknown;
    self_ordering_image_background_ids?: unknown;
  },
>(vals: T, isNew: boolean): T {
  if (!vals.self_ordering_mode) return { ...vals };
  const result = { ...vals };
  if (!vals.self_ordering_image_home_ids) {
    result.self_ordering_image_home_ids = defaultSplashHomeCommands();
  }
  if (isNew && !vals.self_ordering_image_background_ids) {
    result.self_ordering_image_background_ids = [[0, 0, { ...SPLASH_BACKGROUND }]];
  }
  return result;
}
