// Pure ports of the account_payment payment-method behavior of Odoo 20.
// Source: odoo-old/addons/account_payment/models/
//   account_payment_method._get_payment_method_information         :10-20
//   account_payment_method_line._compute_name                      :19-24
//   account_payment_method_line._compute_payment_provider_id       :26-58
//   account_payment_method_line._unlink_except_installed_payment_provider :61-72
//
// The functions take plain values: no recordset, ORM, database or access.
// Searches are the caller's; translated texts become message descriptors.

// ---------------------------------------------------------------------------
// _get_payment_method_information (account_payment_method.py:10-20)
// ---------------------------------------------------------------------------

export interface PaymentMethodInformation {
  /** 'electronic' for provider codes; the base mapping may use other modes. */
  readonly mode: string;
  /** The Odoo tuple `('bank',)`. */
  readonly type: readonly string[];
}

/**
 * _get_payment_method_information (account_payment_method.py:10-20): every
 * payment provider code except 'none' and 'custom' becomes an electronic
 * method backed by a bank account, overriding any base entry.
 */
export function mergePaymentMethodInformation(
  base: Readonly<Record<string, PaymentMethodInformation>>,
  providerCodes: readonly string[],
): Record<string, PaymentMethodInformation> {
  const result: Record<string, PaymentMethodInformation> = { ...base };
  for (const code of providerCodes) {
    if (code === 'none' || code === 'custom') {
      continue;
    }
    result[code] = { mode: 'electronic', type: ['bank'] };
  }
  return result;
}

// ---------------------------------------------------------------------------
// _compute_name (account_payment_method_line.py:19-24)
// ---------------------------------------------------------------------------

export interface PaymentMethodLineNameInput {
  /** `line.name` after the base compute (the payment method's name). */
  readonly name: string | false | null;
  /** `line.payment_provider_id.name`; null when there is no provider. */
  readonly providerName: string | null;
}

/**
 * _compute_name (account_payment_method_line.py:19-24): after the base name
 * compute, a line linked to a provider and left without a name takes the
 * provider's name.
 */
export function computePaymentMethodLineName(input: PaymentMethodLineNameInput): string | null {
  if (input.providerName && !input.name) {
    return input.providerName;
  }
  return input.name || null;
}

// ---------------------------------------------------------------------------
// _compute_payment_provider_id (account_payment_method_line.py:26-58)
// ---------------------------------------------------------------------------

export interface PaymentMethodProviderInput {
  /** `line.journal_id.company_id.id`; null when the journal has no company. */
  readonly companyId: bigint | null;
  /** `line.payment_method_id.id`; null when unset. */
  readonly paymentMethodId: bigint | null;
  /** `line.payment_provider_id.id` before the compute. */
  readonly currentProviderId: bigint | null;
  /**
   * `method_information_mapping[payment_method_id]['mode']`; null when the
   * method is not in the mapping.
   */
  readonly methodMode: string | null;
  readonly manageProviders: boolean;
  /**
   * `providers_per_code[company_id][code]`. Odoo stores a Python set, whose
   * iteration order is unspecified; the caller supplies the candidates in
   * the order it wants them tried.
   */
  readonly providerIds: readonly bigint[];
  /**
   * Provider ids already set on the journal's inbound and outbound lines
   * whose method is electronic, i.e. the protected providers. An unset
   * provider contributes Odoo's False, which never matches a real id.
   */
  readonly protectedProviderIds: readonly (bigint | null)[];
}

/**
 * _compute_payment_provider_id (account_payment_method_line.py:26-58): a line
 * with a company, a method, no provider yet, provider management on and an
 * electronic method takes the first candidate provider of its code that the
 * journal does not already protect on another electronic line. Otherwise the
 * field keeps its current value.
 *
 * Gap: `next(iter(set))` has no defined order in Odoo; the port takes the
 * caller's ordered candidate list.
 */
export function computePaymentProviderId(input: PaymentMethodProviderInput): bigint | null {
  if (
    input.companyId == null ||
    input.paymentMethodId == null ||
    input.currentProviderId != null ||
    !input.manageProviders ||
    input.methodMode !== 'electronic'
  ) {
    return input.currentProviderId;
  }
  const protectedIds = new Set(input.protectedProviderIds.filter((id): id is bigint => id != null));
  return input.providerIds.find((id) => !protectedIds.has(id)) ?? null;
}

// ---------------------------------------------------------------------------
// _unlink_except_installed_payment_provider
// (account_payment_method_line.py:61-72)
// ---------------------------------------------------------------------------

export interface PaymentMethodLineProvider {
  readonly displayName: string;
  /** `provider.module_state`. */
  readonly moduleState: string;
}

export interface PaymentMethodLineUnlinkCheck {
  readonly blocked: boolean;
  /**
   * The linked providers that are not 'to remove', to be joined with ', ' in
   * the Odoo message "You can't delete a payment method that is linked to an
   * installed provider.\nLinked providers(s): %s".
   */
  readonly linkedProviderNames: readonly string[];
}

/**
 * _unlink_except_installed_payment_provider
 * (account_payment_method_line.py:61-72): a method line linked to a provider
 * that is installed (any module state except 'to remove') cannot be deleted.
 */
export function checkPaymentMethodLineUnlink(
  providers: readonly PaymentMethodLineProvider[],
): PaymentMethodLineUnlinkCheck {
  const activeProviders = providers.filter((provider) => provider.moduleState !== 'to remove');
  return {
    blocked: activeProviders.length > 0,
    linkedProviderNames: activeProviders.map((provider) => provider.displayName),
  };
}
