// Pure webhook validation and routing decisions for the Mercado Pago POS
// controller (controllers/main.py). HTTP transport, DB lookups and the bus
// notification are the caller's responsibility.

import { createHmac, timingSafeEqual } from "node:crypto";

export type MercadoPagoExternalReference = {
  sessionId: number;
  paymentMethodId: number;
  orderUuid: string;
};

export type MercadoPagoWebhookParseErrorReason =
  | "missing-x-request-id"
  | "missing-x-signature"
  | "bad-signature-format"
  | "missing-or-malformed-data"
  | "missing-or-malformed-external-reference";

export type MercadoPagoWebhookParseResult =
  | { ok: false; status: 400; reason: MercadoPagoWebhookParseErrorReason }
  | {
      ok: true;
      xRequestId: string;
      ts: string;
      v1: string;
      /** Query param `data.id` (used for signature); empty string when absent. */
      dataId: string;
      externalReference: MercadoPagoExternalReference;
    };

export type MercadoPagoWebhookRequest = {
  headers: {
    xRequestId?: string | null;
    xSignature?: string | null;
  };
  /** Parsed JSON body (null/undefined when missing or malformed). */
  body: unknown;
  /** Query parameter `data.id` (Odoo reads it from kwargs). */
  queryDataId?: string | null;
};

const EXTERNAL_REFERENCE_RE =
  /^(\d+)_(\d+)_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** Parses the `ts` and `v1` fields from an X-Signature header. */
export function parseMercadoPagoSignature(
  xSignature: string,
): { ts: string; v1: string } | null {
  const tsMatch = /ts=(\d+)/.exec(xSignature);
  const v1Match = /v1=([a-f0-9]+)/.exec(xSignature);
  const ts = tsMatch?.[1] ?? null;
  const v1 = v1Match?.[1] ?? null;
  if (!ts || !v1) {
    return null;
  }
  return { ts, v1 };
}

/** Parses the external reference `<session>_<payment_method>_<uuid>`. */
export function parseMercadoPagoExternalReference(
  externalReference: string,
): MercadoPagoExternalReference | null {
  const match = EXTERNAL_REFERENCE_RE.exec(externalReference);
  if (!match) {
    return null;
  }
  return {
    sessionId: Number(match[1]),
    paymentMethodId: Number(match[2]),
    orderUuid: match[3] as string,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates and parses a Mercado Pago webhook request up to (but not
 * including) session lookup and signature verification. This preserves Odoo's
 * check order so the response status matches the controller.
 */
export function parseMercadoPagoWebhook(
  request: MercadoPagoWebhookRequest,
): MercadoPagoWebhookParseResult {
  const xRequestId = request.headers.xRequestId;
  if (!xRequestId) {
    return { ok: false, status: 400, reason: "missing-x-request-id" };
  }

  const xSignature = request.headers.xSignature;
  if (!xSignature) {
    return { ok: false, status: 400, reason: "missing-x-signature" };
  }

  const sig = parseMercadoPagoSignature(xSignature);
  if (!sig) {
    return { ok: false, status: 400, reason: "bad-signature-format" };
  }

  const body = request.body;
  if (!isRecord(body) || body.type !== "order") {
    return { ok: false, status: 400, reason: "missing-or-malformed-data" };
  }

  const data = isRecord(body.data) ? body.data : undefined;
  const externalReference =
    typeof data?.external_reference === "string" ? data.external_reference : null;
  const parsedRef =
    externalReference === null
      ? null
      : parseMercadoPagoExternalReference(externalReference);
  if (!parsedRef) {
    return {
      ok: false,
      status: 400,
      reason: "missing-or-malformed-external-reference",
    };
  }

  return {
    ok: true,
    xRequestId,
    ts: sig.ts,
    v1: sig.v1,
    dataId: request.queryDataId ?? "",
    externalReference: parsedRef,
  };
}

/**
 * Builds the manifest signed by Mercado Pago. MP signs the `data.id` query
 * param lowercased even though it is sent uppercase.
 */
export function buildMercadoPagoWebhookSignatureTemplate(input: {
  dataId: string;
  xRequestId: string;
  ts: string;
}): string {
  return `id:${input.dataId.toLowerCase()};request-id:${input.xRequestId};ts:${input.ts};`;
}

/** Computes the HMAC-SHA256 hex digest for a webhook manifest. */
export function computeMercadoPagoWebhookSignature(
  secretKey: string,
  template: string,
): string {
  return createHmac("sha256", secretKey).update(template).digest("hex");
}

/**
 * Verifies a Mercado Pago webhook signature using timing-safe comparison.
 * The signed value is the `data.id` query parameter (lowercased), the request
 * id and the timestamp.
 */
export function verifyMercadoPagoWebhookSignature(input: {
  secretKey: string;
  dataId: string;
  xRequestId: string;
  ts: string;
  v1: string;
}): boolean {
  const template = buildMercadoPagoWebhookSignatureTemplate(input);
  const expected = computeMercadoPagoWebhookSignature(input.secretKey, template);
  const expectedBuf = Buffer.from(expected, "hex");
  const receivedBuf = Buffer.from(input.v1, "hex");
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, receivedBuf);
}

export type MercadoPagoWebhookRouteResult =
  | { ok: false; status: 200; reason: "invalid-session" | "invalid-payment-method" }
  | { ok: true; sessionConfigId: number; paymentMethodId: number };

/**
 * Resolves a validated webhook to the target POS session/payment method.
 * Odoo acknowledges (200 OK) unknown sessions and unknown/non-MP methods to
 * avoid Mercado Pago retries for messages not meant for this instance.
 */
export function resolveMercadoPagoWebhookRoute(input: {
  externalReference: MercadoPagoExternalReference;
  session:
    | {
        exists: boolean;
        state: string;
        configId: number;
        paymentMethodIds: readonly number[];
      }
    | null
    | undefined;
  paymentMethod:
    | {
        id: number;
        paymentProvider: string;
      }
    | null
    | undefined;
}): MercadoPagoWebhookRouteResult {
  const session = input.session;
  if (!session || !session.exists || session.state === "closed") {
    return { ok: false, status: 200, reason: "invalid-session" };
  }

  const method = input.paymentMethod;
  const inConfig =
    method !== null &&
    method !== undefined &&
    session.paymentMethodIds.includes(method.id);
  if (!inConfig || method.paymentProvider !== "mercado_pago") {
    return { ok: false, status: 200, reason: "invalid-payment-method" };
  }

  return {
    ok: true,
    sessionConfigId: session.configId,
    paymentMethodId: method.id,
  };
}

/** Builds the frontend notification payload Odoo sends over the bus. */
export function buildMercadoPagoWebhookNotification(input: {
  sessionConfigId: number;
  paymentMethodId: number;
}): { payment_method_id: number; config_id: number } {
  return {
    payment_method_id: input.paymentMethodId,
    config_id: input.sessionConfigId,
  };
}
