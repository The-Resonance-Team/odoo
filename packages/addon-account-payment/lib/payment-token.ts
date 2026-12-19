// Pure ports of the account_payment payment-token computes of Odoo 20.
// Source: odoo-old/addons/account_payment/
//   models/account_payment.py
//     _compute_suitable_payment_token_ids          :73-84
//     _compute_use_electronic_payment_method       :86-92
//     _onchange_set_payment_token_id              :116-130
//   wizards/account_payment_register.py
//     _compute_suitable_payment_token_ids          :34-56
//     _compute_use_electronic_payment_method       :58-64
//     _compute_payment_token_id                   :66-79
//
// The functions decide values and structured search filters: searches are the
// caller's. Odoo's `_check_company_domain(company)` is modeled as a company id
// with the usual shared-record (company_id False) allowance.

/** `payment_method_code in codes` where codes are the provider code keys. */
export function computeUseElectronicPaymentMethod(
  paymentMethodCode: string | false | null,
  providerCodes: readonly string[],
): boolean {
  return paymentMethodCode != null && paymentMethodCode !== false
    ? providerCodes.includes(paymentMethodCode)
    : false;
}

export interface TokenSearch {
  readonly search: boolean;
  /** `_check_company_domain`: company_id is this company or False. */
  readonly companyId?: bigint;
  /** `('provider_id.capture_manually', '=', False)`. */
  readonly captureManually?: false;
  /** `('partner_id', 'in', ...)`, in Odoo recordset order. */
  /** partner_id equality; null is Odoo False. */
  readonly partnerId?: bigint | null;
  readonly partnerIds?: readonly bigint[];
  /** `('provider_id', '=', ...)`. */
  readonly providerId?: bigint | null;
}

// ---------------------------------------------------------------------------
// account_payment._compute_suitable_payment_token_ids (account_payment.py:73-84)
// ---------------------------------------------------------------------------

export interface PaymentSuitableTokenInput {
  readonly useElectronicPaymentMethod: boolean;
  readonly companyId: bigint;
  /** `payment.commercial_partner_id.id`; null when empty. */
  readonly commercialPartnerId: bigint | null;
  /** `payment.payment_method_line_id.payment_provider_id.id`; null when empty. */
  readonly providerId: bigint | null;
}

/**
 * _compute_suitable_payment_token_ids (account_payment.py:73-84): an
 * electronic payment searches the company's tokens that are not captured
 * manually for its commercial partner and its provider; otherwise the field is
 * cleared.
 */
export function computePaymentSuitableTokenSearch(input: PaymentSuitableTokenInput): TokenSearch {
  if (!input.useElectronicPaymentMethod) {
    return { search: false };
  }
  return {
    search: true,
    companyId: input.companyId,
    captureManually: false,
    partnerId: input.commercialPartnerId,
    providerId: input.providerId,
  };
}

// ---------------------------------------------------------------------------
// account_payment._onchange_set_payment_token_id (account_payment.py:116-130)
// ---------------------------------------------------------------------------

export interface OnchangeTokenInput {
  /** `payment.payment_method_code in codes`. */
  readonly hasElectronicCode: boolean;
  readonly commercialPartnerId: bigint | null;
  readonly journalId: bigint | null;
  /** First token of the onchange search; null when none. */
  readonly matchingTokenId: bigint | null;
}

/**
 * _onchange_set_payment_token_id (account_payment.py:116-130): without an
 * electronic code, a commercial partner or a journal the token is cleared;
 * otherwise it is the first matching token. The search itself (company,
 * partner, provider not capturing manually) is the caller's.
 */
export function computeOnchangePaymentTokenId(input: OnchangeTokenInput): bigint | null {
  if (!input.hasElectronicCode || input.commercialPartnerId == null || input.journalId == null) {
    return null;
  }
  return input.matchingTokenId;
}

// ---------------------------------------------------------------------------
// account_payment_register._compute_suitable_payment_token_ids
// (account_payment_register.py:34-56)
// ---------------------------------------------------------------------------

export interface RegisterSuitableTokenInput {
  readonly canEditWizard: boolean;
  readonly useElectronicPaymentMethod: boolean;
  readonly providerId: bigint | null;
  /** `provider.sudo().capture_manually`. */
  readonly providerCaptureManually: boolean;
  /** `wizard.partner_id.commercial_partner_id.id`; null when empty. */
  readonly commercialPartnerId: bigint | null;
  /** `batch['lines'].move_id.partner_id.ids`, unique in recordset order. */
  readonly batchMovePartnerIds: readonly bigint[];
  readonly companyId: bigint;
}

/**
 * _compute_suitable_payment_token_ids (account_payment_register.py:34-56): an
 * editable wizard with an electronic method whose provider does not capture
 * manually searches the company's tokens for the commercial partner, plus the
 * batch move's partner when there is exactly one, and for the provider.
 * Otherwise the field is cleared.
 */
export function computeRegisterSuitableTokenSearch(input: RegisterSuitableTokenInput): TokenSearch {
  if (
    !input.canEditWizard ||
    !input.useElectronicPaymentMethod ||
    input.providerId == null ||
    input.providerCaptureManually
  ) {
    return { search: false };
  }
  const partnerIds: bigint[] = [];
  if (input.commercialPartnerId != null) {
    partnerIds.push(input.commercialPartnerId);
  }
  if (input.batchMovePartnerIds.length === 1) {
    const batchPartnerId = input.batchMovePartnerIds[0];
    if (!partnerIds.includes(batchPartnerId)) {
      partnerIds.push(batchPartnerId);
    }
  }
  return {
    search: true,
    companyId: input.companyId,
    partnerIds,
    providerId: input.providerId,
  };
}

// ---------------------------------------------------------------------------
// account_payment_register._compute_payment_token_id
// (account_payment_register.py:66-79)
// ---------------------------------------------------------------------------

export interface RegisterTokenIdInput {
  readonly hasPaymentMethodLine: boolean;
  readonly paymentMethodLineCode: string | false | null;
  readonly providerCodes: readonly string[];
  readonly currentTokenId: bigint | null;
  readonly suitableTokenIds: readonly bigint[];
}

/**
 * _compute_payment_token_id (account_payment_register.py:66-79): a payment
 * method line whose code is not a provider code clears the token; a token that
 * is still suitable is kept; otherwise the first suitable token is selected.
 */
export function computeRegisterPaymentTokenId(input: RegisterTokenIdInput): bigint | null {
  const code = input.paymentMethodLineCode;
  if (
    input.hasPaymentMethodLine &&
    (code == null || code === false || !input.providerCodes.includes(code))
  ) {
    return null;
  }
  if (input.currentTokenId != null && input.suitableTokenIds.includes(input.currentTokenId)) {
    return input.currentTokenId;
  }
  return input.suitableTokenIds[0] ?? null;
}
