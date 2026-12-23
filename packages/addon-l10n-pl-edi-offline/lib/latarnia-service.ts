// Pure part of Odoo 20's l10n_pl_edi_offline KsefLatarniaService.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/tools/ksef_latarnia_service.py
//   __init__ (:11-16), the test-mode flag and endpoint
//   get_status (:34-38)
//   get_messages (:40-44)
//
// The HTTP GET, its timeout and its exception handling stay out of scope.
import { LATARNIA_TEST_MODE } from './constants';
import type { LatarniaMessage, LatarniaStatusData } from './latarnia';

/** The mode flag (ksef_latarnia_service.py:13-15): only 'test' is stubbed. */
export function latarniaTestMode(mode: string | null | undefined): boolean {
  return (mode || 'prod') === LATARNIA_TEST_MODE;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * get_status (ksef_latarnia_service.py:34-38): in test mode the Latarnia is
 * stubbed as AVAILABLE; otherwise Odoo returns the JSON answer only when it is
 * a dict, and None for anything else.
 */
export function latarniaStatus(
  mode: string | null | undefined,
  data: unknown,
): LatarniaStatusData | null {
  if (latarniaTestMode(mode)) {
    return { status: 'AVAILABLE' };
  }
  return isRecord(data) ? (data as LatarniaStatusData) : null;
}

/**
 * get_messages (ksef_latarnia_service.py:40-44): in test mode there are no
 * announcements; otherwise Odoo returns the JSON answer only when it is a
 * list, and None for anything else.
 */
export function latarniaMessages(
  mode: string | null | undefined,
  data: unknown,
): LatarniaMessage[] | null {
  if (latarniaTestMode(mode)) {
    return [];
  }
  return Array.isArray(data) ? (data as LatarniaMessage[]) : null;
}
