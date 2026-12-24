// Pure port of payment_mercado_pago's payment form interaction
// (static/src/interactions/payment_form.js, Odoo 20 @ 67611077d3ee). The DOM,
// the MercadoPago SDK objects, the bricks builder, RPC and dialogs stay with
// the caller; these functions decide which branch Odoo takes and the values
// it passes on.

export interface InlineFormValues {
  readonly email: string | null;
  readonly public_key: string | null;
  readonly locale: string;
}

function noop(): void {}

export interface CardBrickSettings {
  initialization: { amount: number; payer: { email: string | null } };
  customization: {
    visual: { hideFormTitle: true; hidePaymentButton: true };
    paymentMethods: { maxInstallments: 12 };
  };
  callbacks: { onReady: () => void; onError: () => void };
}

/** The card brick settings (:71-91); callbacks are required even if empty. */
export function cardBrickSettings(values: {
  readonly amount: number;
  readonly email: string | null;
}): CardBrickSettings {
  return {
    initialization: { amount: values.amount, payer: { email: values.email } },
    customization: {
      visual: { hideFormTitle: true, hidePaymentButton: true },
      paymentMethods: { maxInstallments: 12 },
    },
    callbacks: { onReady: noop, onError: noop },
  };
}

/** The brick container id (:94). */
export function brickContainerId(providerId: number, paymentOptionId: number): string {
  return `o_mercado_pago_brick_container_${providerId}_${paymentOptionId}`;
}

export interface InlineFormPlanValues {
  readonly providerId: number;
  readonly providerCode: string;
  readonly paymentOptionId: number;
  readonly paymentMethodCode: string | null;
  readonly flow: string;
  readonly lastPaymentOptionId?: number | null;
  /** The radio's `data-mercado-pago-inline-form-values` attribute. */
  readonly inlineFormValuesJson: string;
  readonly amount: number;
  readonly hasBricksBuilder: boolean;
}

export type InlineFormPlan =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'skip' }
  | { readonly kind: 'reuse'; readonly flow: 'direct' }
  | { readonly kind: 'keep-redirect' }
  | {
      readonly kind: 'mount';
      readonly flow: 'direct';
      readonly publicKey: string;
      readonly locale: string;
      readonly email: string | null;
      readonly settings: CardBrickSettings;
      readonly containerId: string;
      readonly reuseBricksBuilder: boolean;
    };

/**
 * _prepareInlineForm (:33-98): delegate for other provider/method, skip
 * tokens, reuse an already mounted brick, keep the redirect flow without a
 * public key, otherwise mount the card brick after switching to the direct
 * flow.
 */
export function planInlineForm(values: InlineFormPlanValues): InlineFormPlan {
  if (values.providerCode !== 'mercado_pago' || values.paymentMethodCode !== 'card') {
    return { kind: 'delegate' };
  }
  if (values.flow === 'token') return { kind: 'skip' };
  if (values.paymentOptionId === values.lastPaymentOptionId) {
    return { kind: 'reuse', flow: 'direct' };
  }
  // Odoo parses the radio dataset before it looks at the public key.
  const inline = JSON.parse(values.inlineFormValuesJson) as InlineFormValues;
  if (!inline.public_key) return { kind: 'keep-redirect' };
  return {
    kind: 'mount',
    flow: 'direct',
    publicKey: inline.public_key,
    locale: inline.locale,
    email: inline.email,
    settings: cardBrickSettings({ amount: values.amount, email: inline.email }),
    containerId: brickContainerId(values.providerId, values.paymentOptionId),
    reuseBricksBuilder: values.hasBricksBuilder,
  };
}

export type InitiateFlowPlan =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'continue' };

/**
 * _initiatePaymentFlow (:111-126): tokens and redirect flows delegate; a
 * direct card payment without brick data shows an error instead of
 * continuing.
 */
export function planInitiatePaymentFlow(values: {
  readonly providerCode: string;
  readonly flow: string;
  readonly formData: unknown;
}): InitiateFlowPlan {
  if (values.providerCode !== 'mercado_pago' || values.flow !== 'direct') {
    return { kind: 'delegate' };
  }
  if (!values.formData) return { kind: 'error', message: 'Incorrect payment details' };
  return { kind: 'continue' };
}

export interface ProcessingValues {
  readonly reference: string;
  readonly amount: number;
}

export interface MercadoPagoFormData {
  readonly token: string;
  readonly installments: number;
  readonly payment_method_id: string;
  readonly issuer_id: string | number;
}

export interface DirectFlowRpcPayload {
  readonly reference: string;
  readonly transaction_amount: number;
  readonly token: string;
  readonly installments: number;
  readonly payment_method_brand: string;
  readonly issuer_id: string | number;
}

/** _processDirectFlow (:146-153): the RPC payload of the card payment. */
export function directFlowRpcPayload(
  processingValues: ProcessingValues,
  formData: MercadoPagoFormData,
): DirectFlowRpcPayload {
  return {
    reference: processingValues.reference,
    transaction_amount: processingValues.amount,
    token: formData.token,
    installments: formData.installments,
    payment_method_brand: formData.payment_method_id,
    issuer_id: formData.issuer_id,
  };
}

export type DirectFlowErrorPlan =
  | { readonly kind: 'dialog'; readonly title: string; readonly message: string }
  | { readonly kind: 'reject' };

/**
 * _processDirectFlow (:155-162): an RPC error shows the payment failure
 * dialog; anything else is re-rejected to the caller.
 */
export function planDirectFlowError(error: {
  readonly isRpcError: boolean;
  readonly message?: string;
}): DirectFlowErrorPlan {
  if (!error.isRpcError) return { kind: 'reject' };
  return { kind: 'dialog', title: 'Payment processing failed', message: error.message ?? '' };
}
