// Pure port of the Odoo 20 payment_demo token metadata
// (models/payment_token.py). The ORM field declaration and the base
// display-name builder stay with the caller.
//
// Sources:
//   odoo-old/addons/payment_demo/models/payment_token.py:9-33

import { isDemoProvider } from './provider';

/** The demo_simulated_state values (payment_token.py:12-17). */
export const DEMO_SIMULATED_STATES = ['pending', 'done', 'cancel', 'error'] as const;

export type DemoSimulatedState = (typeof DEMO_SIMULATED_STATES)[number];

/** The demo_simulated_state labels, in declaration order (:12-17). */
export const DEMO_SIMULATED_STATE_SELECTION: readonly (readonly [DemoSimulatedState, string])[] = [
  ['pending', 'Pending'],
  ['done', 'Confirmed'],
  ['cancel', 'Canceled'],
  ['error', 'Error'],
];

/**
 * _build_display_name (:20-33): whether the token name is padded. Demo
 * tokens are never padded; every other provider keeps the caller's choice.
 */
export function tokenDisplayNameShouldPad(providerCode: string): boolean {
  return !isDemoProvider(providerCode);
}
