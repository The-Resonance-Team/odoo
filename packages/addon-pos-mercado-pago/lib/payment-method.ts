// Pure decisions for the Mercado Pago POS payment method
// (models/pos_payment_method.py). ORM writes, access checks against env and
// the HTTP calls are the caller's responsibility.

import {
  MERCADO_PAGO_PLATFORM_ID,
  MERCADO_PAGO_PROVIDER_SELECTION,
  MERCADO_PAGO_SELF_ORDER_ACTIONS,
  MERCADO_PAGO_WEBHOOK_ROUTE,
} from "./constants";

export type MercadoPagoProviderSelection = readonly [string, string];

/** Appends the Mercado Pago terminal provider to a selection list. */
export function appendMercadoPagoProvider<T>(
  providers: readonly T[],
): (T | MercadoPagoProviderSelection)[] {
  return [...providers, MERCADO_PAGO_PROVIDER_SELECTION];
}

/** Appends the Mercado Pago self-order actions to an action list. */
export function appendMercadoPagoSelfOrderActions<T>(
  actions: readonly T[],
): (T | (typeof MERCADO_PAGO_SELF_ORDER_ACTIONS)[number])[] {
  return [...actions, ...MERCADO_PAGO_SELF_ORDER_ACTIONS];
}

/** Access decision: the POS user group is required. */
export function canAccessMercadoPago(hasPosUserGroup: boolean): boolean {
  return hasPosUserGroup;
}

/** Computes the webhook endpoint URL from the web base URL. */
export function computeMercadoPagoWebhookEndpoint(baseUrl: string): string {
  return `${baseUrl}${MERCADO_PAGO_WEBHOOK_ROUTE}`;
}

export type ForcePdvPayload = {
  terminals: { id: string; operating_mode: "PDV" }[];
};

/** Builds the payload that forces a terminal into PDV mode. */
export function buildForcePdvPayload(terminalId: string): ForcePdvPayload {
  return { terminals: [{ id: terminalId, operating_mode: "PDV" }] };
}

/**
 * Whether a force-PDV response confirms the terminal is in PDV mode.
 * Odoo raises when this is false.
 */
export function isForcePdvSuccess(response: unknown): boolean {
  if (typeof response !== "object" || response === null) {
    return false;
  }
  const terminals = (response as { terminals?: unknown }).terminals;
  if (!Array.isArray(terminals) || terminals.length === 0) {
    return false;
  }
  const first = terminals[0] as { operating_mode?: unknown };
  return first.operating_mode === "PDV";
}

export type MercadoPagoOrderCreateInput = Record<string, unknown> & {
  type?: string;
  external_reference?: string;
  transactions?: unknown;
};

export type MercadoPagoOrderCreatePayload = MercadoPagoOrderCreateInput & {
  config: { point: { terminal_id: string } };
  integration_data: { platform_id: string };
  expiration_time: "PT30M";
};

/**
 * Builds the Mercado Pago order payload. The terminal id is injected
 * server-side (not trusted from the frontend), the integrator id goes in the
 * body, and the order carries a fixed 30-minute expiration.
 *
 * Odoo mutates the input dict in place; this port returns a new object.
 */
export function buildMercadoPagoOrderPayload(
  infos: MercadoPagoOrderCreateInput,
  terminalId: string,
): MercadoPagoOrderCreatePayload {
  return {
    ...infos,
    config: {
      point: {
        terminal_id: terminalId,
      },
    },
    integration_data: {
      platform_id: MERCADO_PAGO_PLATFORM_ID,
    },
    expiration_time: "PT30M",
  };
}

export type MercadoPagoPayment = { id: string; [key: string]: unknown };
export type MercadoPagoOrder = {
  transactions?: { payments?: MercadoPagoPayment[] };
  [key: string]: unknown;
};

/** Extracts the first payment id from an order, or null when absent. */
export function extractMercadoPagoPaymentId(
  order: MercadoPagoOrder,
): string | null {
  const payments = order.transactions?.payments;
  if (!payments || payments.length === 0) {
    return null;
  }
  const id = payments[0]?.id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

export type MercadoPagoRefundPlan =
  | { kind: "total"; body: Record<never, never> }
  | {
      kind: "partial";
      body: { transactions: [{ id: string; amount: string | number }] };
    }
  | { kind: "missing-payment"; errorMessage: string };

/**
 * Plans a Mercado Pago refund. A total refund (no amount) sends an empty body.
 * A partial refund needs the original payment id from the order; when the order
 * carries no payment, Odoo returns an error response.
 */
export function planMercadoPagoRefund(input: {
  orderId: string;
  amount?: string | number | null;
  order?: MercadoPagoOrder | null;
}): MercadoPagoRefundPlan {
  if (input.amount === undefined || input.amount === null) {
    return { kind: "total", body: {} };
  }
  const paymentId = input.order ? extractMercadoPagoPaymentId(input.order) : null;
  if (paymentId === null) {
    return {
      kind: "missing-payment",
      errorMessage: `Original Mercado Pago payment not found on order ${input.orderId}`,
    };
  }
  return {
    kind: "partial",
    body: { transactions: [{ id: paymentId, amount: input.amount }] },
  };
}

export type MercadoPagoTerminal = { id?: string; [key: string]: unknown };

export type FindMercadoPagoTerminalResult =
  | { ok: true; terminalId: string }
  | { ok: false; reason: "token-rejected" | "terminal-not-registered" };

/**
 * Finds a terminal whose id contains the serial number entered by the user.
 * Odoo rejects when the response has no `data.terminals` key (bad token) or
 * when no terminal matches the serial number.
 */
export function findMercadoPagoTerminal(
  response: unknown,
  serialNumber: string,
): FindMercadoPagoTerminalResult {
  const data =
    typeof response === "object" && response !== null
      ? ((response as { data?: unknown }).data as Record<string, unknown> | undefined)
      : undefined;
  const terminals = data?.terminals;
  if (!Array.isArray(terminals)) {
    return { ok: false, reason: "token-rejected" };
  }
  const found = (terminals as MercadoPagoTerminal[]).find(
    (terminal) => typeof terminal.id === "string" && terminal.id.includes(serialNumber),
  );
  if (!found || typeof found.id !== "string") {
    return { ok: false, reason: "terminal-not-registered" };
  }
  return { ok: true, terminalId: found.id };
}

/**
 * Whether a write should resolve the terminal (Odoo does this when the serial
 * number or the bearer token changes).
 */
export function shouldResolveTerminalOnWrite(
  vals: Record<string, unknown>,
): boolean {
  return "mp_id_point_smart" in vals || "mp_bearer_token" in vals;
}
