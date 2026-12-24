// Pure port of payment_paypal/utils.py normalization (Odoo 20 @
// 67611077d3ee, utils.py:68-127). PayPal webhook and API responses are opaque
// JSON: the shapes below name only the members the addon reads.
import { VAULT_WEBHOOK_EVENTS } from './const';

export interface PaypalVaultData {
  readonly id?: string | null;
  readonly customer?: Record<string, unknown>;
  readonly payment_source?: Readonly<Record<string, Record<string, unknown>>>;
}

/** `format_vault_payment_source` (utils.py:68-85). */
export function formatVaultPaymentSource(
  vaultData: PaypalVaultData,
  paymentMethodCode: string,
): Record<string, Record<string, unknown>> {
  return {
    [paymentMethodCode]: {
      ...(vaultData.payment_source?.[paymentMethodCode] ?? {}),
      attributes: {
        vault: { id: vaultData.id ?? null, customer: vaultData.customer ?? {} },
      },
    },
  };
}

export interface PaypalAmount {
  readonly value?: string | number | null;
  readonly currency_code?: string | null;
  readonly [key: string]: unknown;
}

export interface PaypalVaultAttributes {
  readonly id?: string | null;
  readonly status?: string | null;
  readonly customer?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

export interface PaypalPaymentSource {
  readonly attributes?: { readonly vault?: PaypalVaultAttributes };
  readonly authentication_result?: {
    readonly liability_shift?: string | null;
    readonly [key: string]: unknown;
  };
  readonly last_digits?: string | null;
  readonly name?: { readonly given_name?: string | null };
  readonly email_address?: string | null;
  readonly [key: string]: unknown;
}

export interface PaypalCapture {
  readonly id?: string | null;
  readonly status?: string | null;
  readonly amount?: PaypalAmount;
  readonly [key: string]: unknown;
}

export interface PaypalPurchaseUnit {
  readonly reference_id?: string | null;
  readonly payments?: { readonly captures?: readonly PaypalCapture[] };
  readonly most_recent_errors?: readonly { readonly description?: string | null }[];
  readonly [key: string]: unknown;
}

export interface PaypalPaymentData {
  readonly id?: string | null;
  readonly intent?: string | null;
  readonly status?: string | null;
  readonly txn_type?: string | null;
  readonly event_type?: string | null;
  readonly pending_reason?: string | null;
  readonly state_message?: string | null;
  readonly landing_route?: string | null;
  readonly reference_id?: string | null;
  readonly amount?: PaypalAmount;
  readonly payment_source?: Readonly<Record<string, PaypalPaymentSource>>;
  readonly purchase_units?: readonly PaypalPurchaseUnit[];
  readonly supplementary_data?: {
    readonly related_ids?: { readonly order_id?: string | null };
  };
  readonly metadata?: { readonly order_id?: string | null };
  readonly merchant_id?: string | null;
  readonly resource?: PaypalPaymentData;
  readonly [key: string]: unknown;
}

export interface PaypalNormalizeOptions {
  readonly hasCaptureData?: boolean;
  readonly eventType?: string | null;
  readonly paymentMethodCode?: string;
}

/**
 * `normalize_payment_data` (utils.py:88-127): flatten the order-creation,
 * capture or webhook response into the data the transaction processing reads.
 * Vault notifications only carry the payment source. When capture data was
 * announced but the capture list is empty, Odoo logs a warning and returns the
 * order-level result unchanged; logging stays with the caller.
 */
export function normalizePaymentData(
  data: PaypalPaymentData,
  options: PaypalNormalizeOptions = {},
): Record<string, unknown> {
  if (options.eventType && VAULT_WEBHOOK_EVENTS.includes(options.eventType)) {
    return {
      event_type: options.eventType,
      payment_source: formatVaultPaymentSource(
        data as PaypalVaultData,
        options.paymentMethodCode ?? '',
      ),
    };
  }

  const purchaseUnits = data.purchase_units ?? [];
  const purchaseUnit = purchaseUnits[0];
  if (!purchaseUnit) throw new Error('purchase_units is empty');
  const result: Record<string, unknown> = {
    payment_source: data.payment_source,
    reference_id: purchaseUnit.reference_id ?? null,
    purchase_units: purchaseUnits,
  };
  if (!options.hasCaptureData) {
    Object.assign(result, purchaseUnit, {
      txn_type: data.intent ?? null,
      id: data.id ?? null,
      status: data.status ?? null,
    });
  } else {
    const captures = purchaseUnit.payments?.captures ?? [];
    if (captures.length > 0) {
      Object.assign(result, captures[0], { txn_type: 'CAPTURE' });
    }
  }
  return result;
}
