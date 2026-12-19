// Pure ports of the account_payment payment-provider behavior of Odoo 20.
// Source: odoo-old/addons/account_payment/models/payment_provider.py
//   _ensure_payment_method_line                     :37-89
//   _get_payment_method_outstanding_account_id      :91-100
//   _get_journal_domain                            :118-119
//   _find_available_providers (pricelist filter)   :132-157
//
// The functions decide values and plans: searches, creates, writes and
// unlinks are returned to the caller, never performed.

// ---------------------------------------------------------------------------
// _get_journal_domain (payment_provider.py:118-119)
// ---------------------------------------------------------------------------

export type JournalDomainTerm = readonly [
  field: string,
  operator: string,
  value: string | number | bigint | boolean,
];

/**
 * _get_journal_domain (payment_provider.py:118-119): a provider's payment
 * journal is a bank journal of its own company.
 */
export function getPaymentProviderJournalDomain(companyId: bigint): readonly JournalDomainTerm[] {
  return [
    ['company_id', '=', companyId],
    ['type', '=', 'bank'],
  ];
}

// ---------------------------------------------------------------------------
// _find_available_providers (payment_provider.py:132-157)
// ---------------------------------------------------------------------------

export interface PricelistProvider {
  readonly id: bigint;
  /** `available_pricelist_ids.ids`; empty means available for every pricelist. */
  readonly availablePricelistIds: readonly bigint[];
}

export interface AvailableProviderFilter {
  readonly availableProviderIds: readonly bigint[];
  readonly unavailableProviderIds: readonly bigint[];
}

/**
 * _find_available_providers (payment_provider.py:132-157): when the partner
 * has a pricelist, a provider with a non-empty allowed-pricelist list is only
 * available if that pricelist is in it. Without a partner pricelist nothing is
 * filtered. Odoo also adds each removed provider to the availability report
 * with the reason 'pricelist not allowed'; the caller builds that report.
 */
export function filterProvidersByPricelist(
  providers: readonly PricelistProvider[],
  partnerPricelistId: bigint | null,
): AvailableProviderFilter {
  if (partnerPricelistId == null) {
    return {
      availableProviderIds: providers.map((provider) => provider.id),
      unavailableProviderIds: [],
    };
  }
  const availableProviderIds: bigint[] = [];
  const unavailableProviderIds: bigint[] = [];
  for (const provider of providers) {
    if (
      provider.availablePricelistIds.length === 0 ||
      provider.availablePricelistIds.includes(partnerPricelistId)
    ) {
      availableProviderIds.push(provider.id);
    } else {
      unavailableProviderIds.push(provider.id);
    }
  }
  return { availableProviderIds, unavailableProviderIds };
}

// ---------------------------------------------------------------------------
// _get_payment_method_outstanding_account_id (payment_provider.py:91-100)
// ---------------------------------------------------------------------------

export interface ChartOutstandingAccounts {
  /** `account_journal_payment_debit_account_id` on the chart template. */
  readonly debitAccountId: bigint | null;
  /** `account_journal_payment_credit_account_id` on the chart template. */
  readonly creditAccountId: bigint | null;
}

export interface OutstandingAccountInput {
  /** `self.code`. */
  readonly code: string;
  /** `payment_method_id.payment_type`. */
  readonly paymentType: string;
  readonly chartAccounts: ChartOutstandingAccounts;
  /** `company_id.transfer_account_id.id`; null when unset. */
  readonly transferAccountId: bigint | null;
}

/**
 * _get_payment_method_outstanding_account_id (payment_provider.py:91-100): a
 * 'custom' provider has no outstanding account; otherwise inbound methods use
 * the chart's debit account and other methods its credit account, falling back
 * to the company transfer account.
 */
export function computePaymentMethodOutstandingAccountId(
  input: OutstandingAccountInput,
): bigint | null {
  if (input.code === 'custom') {
    return null;
  }
  const chartAccountId =
    input.paymentType === 'inbound'
      ? input.chartAccounts.debitAccountId
      : input.chartAccounts.creditAccountId;
  return chartAccountId ?? input.transferAccountId;
}

// ---------------------------------------------------------------------------
// _ensure_payment_method_line (payment_provider.py:37-89)
// ---------------------------------------------------------------------------

export interface PaymentMethodLineRef {
  readonly id: bigint;
  readonly journalId: bigint | null;
  readonly paymentAccountId?: bigint | null;
}

export interface EnsurePaymentMethodLineInput {
  /** `self.id` is set (the method returns early for a new provider). */
  readonly hasId: boolean;
  readonly providerId: bigint;
  readonly providerName: string;
  /** `self.journal_id.id`; null when the provider has no journal. */
  readonly journalId: bigint | null;
  /** `self._get_code()`. */
  readonly code: string;
  /** `self._get_provider_payment_method(code).id`; null when none exists. */
  readonly defaultPaymentMethodId: bigint | null;
  /**
   * The first line of this provider with a journal:
   * search([('payment_provider_id', '=', self.id), ('journal_id', '!=', False)], limit=1).
   */
  readonly providerLine: PaymentMethodLineRef | null;
  /**
   * When no provider line exists: the first company line of the same code
   * with no provider and a journal.
   */
  readonly sameCodeLine: PaymentMethodLineRef | null;
  /**
   * The first company line of the same code, whatever its provider, whose
   * payment account a created line inherits.
   */
  readonly sameCodeLineForAccount: { readonly paymentAccountId: bigint | null } | null;
  readonly allowCreate: boolean;
  /** `_get_payment_method_outstanding_account_id(default_payment_method)`. */
  readonly outstandingAccountId: bigint | null;
}

export type EnsurePaymentMethodLinePlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'unlink'; readonly lineId: bigint }
  | {
      readonly kind: 'update';
      readonly lineId: bigint;
      readonly values: {
        readonly paymentProviderId: bigint;
        readonly journalId: bigint | null;
        readonly name: string;
      };
    }
  | {
      readonly kind: 'create';
      readonly values: {
        readonly name: string;
        readonly paymentMethodId: bigint;
        readonly journalId: bigint | null;
        readonly paymentProviderId: bigint;
        readonly paymentAccountId: bigint | null;
      };
    };

/**
 * _ensure_payment_method_line (payment_provider.py:37-89): aligns the
 * provider's payment method line with its journal. A provider left without a
 * journal unlinks its line; otherwise an existing line (the provider's, else a
 * same-code line) is claimed and updated, or a new line is created with the
 * provider's outstanding account. A SEPA direct debit line is named
 * 'Online SEPA'.
 *
 * Note: Odoo searches the line set itself; this plan takes the already
 * searched records. Odoo also assigns a False journal when no journal is set
 * and a same-code line exists; that assignment is preserved.
 */
export function planEnsurePaymentMethodLine(
  input: EnsurePaymentMethodLineInput,
): EnsurePaymentMethodLinePlan {
  if (!input.hasId || input.defaultPaymentMethodId == null) {
    return { kind: 'none' };
  }
  let line = input.providerLine;
  if (input.journalId == null && line) {
    return { kind: 'unlink', lineId: line.id };
  }
  if (!line) {
    line = input.sameCodeLine;
  }
  if (line) {
    return {
      kind: 'update',
      lineId: line.id,
      values: {
        paymentProviderId: input.providerId,
        journalId: input.journalId,
        name: input.providerName,
      },
    };
  }
  if (!input.allowCreate) {
    return { kind: 'none' };
  }
  return {
    kind: 'create',
    values: {
      name: input.code === 'sepa_direct_debit' ? 'Online SEPA' : input.providerName,
      paymentMethodId: input.defaultPaymentMethodId,
      journalId: input.journalId,
      paymentProviderId: input.providerId,
      paymentAccountId: input.sameCodeLineForAccount
        ? input.sameCodeLineForAccount.paymentAccountId
        : input.outstandingAccountId,
    },
  };
}
