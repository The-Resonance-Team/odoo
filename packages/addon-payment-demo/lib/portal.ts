// Pure port of the Odoo 20 payment_demo controller decisions
// (controllers/main.py, controllers/portal.py). The HTTP route, the sudo
// search and record calls and the transaction creation stay with the caller.
//
// Sources:
//   odoo-old/addons/payment_demo/controllers/main.py:7-17
//   odoo-old/addons/payment_demo/controllers/portal.py:20-26

import { isDemoProvider } from './provider';

/** The simulation route (controllers/main.py:7). */
export const DEMO_SIMULATION_URL = '/payment/demo/simulate_payment';

/** The JSON-RPC payload the Demo payment form sends (payment_demo_mixin.js:17-21). */
export interface DemoSimulationPayload {
  readonly reference: string;
  readonly payment_details: string;
  readonly simulated_state: string;
}

/**
 * The payload for the simulation route. The caller reads the two DOM inputs
 * and the processing values.
 */
export function buildSimulationPayload(
  processingValues: { readonly reference: string },
  customerInput: string,
  simulatedState: string,
): DemoSimulationPayload {
  return {
    reference: processingValues.reference,
    payment_details: customerInput,
    simulated_state: simulatedState,
  };
}

/**
 * The _create_transaction guard (controllers/portal.py:20-26): a Demo
 * provider that the availability search did not return is misconfigured. The
 * search itself stays with the caller.
 */
export function demoProviderIsUnavailable(
  providerCode: string,
  providerId: number,
  availableProviderIds: readonly number[],
): boolean {
  return isDemoProvider(providerCode) && !availableProviderIds.includes(providerId);
}

/** The validation message (portal.py:25). */
export function providerConfigurationError(providerName: string): string {
  return 'Provider ' + providerName + ' is not properly configured.';
}
