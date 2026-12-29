import {
  ADYEN_ENDPOINT_TEMPLATES,
  type AdyenEndpoints,
  type AdyenEnvironment,
  type AdyenOperation,
} from './const';

// Odoo 20 source: odoo-old/addons/pos_adyen/models/pos_payment_method.py

export type TerminalProviderSelection = readonly [value: string, label: string];

export interface AdyenPaymentMethodIdentity {
  readonly id: number | string;
  readonly adyenTerminalIdentifier: string | null | undefined;
  readonly companyId: number | string | null | undefined;
  readonly companyName?: string | null;
  readonly displayName?: string | null;
}

/**
 * _get_terminal_provider_selection(): append ('adyen', 'Adyen').
 */
export function getTerminalProviderSelection(
  base: readonly TerminalProviderSelection[],
): TerminalProviderSelection[] {
  return [...base, ['adyen', 'Adyen'] as const];
}

/**
 * _load_pos_data_fields(): add adyen fields to POS-loaded fields.
 */
export function loadPosDataFields(base: readonly string[]): string[] {
  return [...base, 'adyen_terminal_identifier', 'adyen_merchant_account'];
}

/**
 * _allowed_actions_in_self_order(): allow proxy_adyen_request and get_latest_adyen_status.
 */
export function allowedActionsInSelfOrder(base: readonly string[]): string[] {
  return [...base, 'proxy_adyen_request', 'get_latest_adyen_status'];
}

export type TerminalIdentifierConflict =
  | { readonly kind: 'same-company'; readonly terminal: string; readonly paymentMethod: string }
  | {
      readonly kind: 'other-company';
      readonly terminal: string;
      readonly company: string;
      readonly paymentMethod: string;
    };

/**
 * _check_adyen_terminal_identifier(): terminal identifier must be unique.
 * Odoo searches sudo() across companies excluding self; same-company conflict
 * and cross-company conflict raise different ValidationErrors.
 *
 * The port returns the conflict (if any) so the caller can raise/render.
 */
export function findTerminalIdentifierConflict(
  current: AdyenPaymentMethodIdentity,
  others: readonly AdyenPaymentMethodIdentity[],
): TerminalIdentifierConflict | null {
  const terminal = current.adyenTerminalIdentifier;
  if (!terminal) return null;
  for (const existing of others) {
    if (existing.id === current.id) continue;
    if (existing.adyenTerminalIdentifier !== terminal) continue;
    if (existing.companyId === current.companyId) {
      return {
        kind: 'same-company',
        terminal,
        paymentMethod: existing.displayName ?? String(existing.id),
      };
    }
    return {
      kind: 'other-company',
      terminal,
      company: existing.companyName ?? String(existing.companyId ?? ''),
      paymentMethod: existing.displayName ?? String(existing.id),
    };
  }
  return null;
}

/** Resolve endpoint URL for an operation/environment. */
export function getAdyenEndpoint(operation: AdyenOperation, environment: AdyenEnvironment): string {
  const template = ADYEN_ENDPOINT_TEMPLATES[operation];
  return template.replace('%s', environment);
}

/** All resolved endpoints for an environment. */
export function getAdyenEndpoints(environment: AdyenEnvironment): AdyenEndpoints {
  return {
    terminal_request: getAdyenEndpoint('terminal_request', environment),
    payment_status: getAdyenEndpoint('payment_status', environment),
    adjust: getAdyenEndpoint('adjust', environment),
    capture: getAdyenEndpoint('capture', environment),
  };
}

export function adyenEnvironment(testMode: boolean): AdyenEnvironment {
  return testMode ? 'test' : 'live';
}
