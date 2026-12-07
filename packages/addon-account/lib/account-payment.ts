// Pure ports of the account.payment default computes (Wave 2 payments slice).
// Sources: odoo-old/addons/account/models/account_payment.py
//   _compute_name                   :452-461
//   _compute_commercial_partner_id  :464-466
//   _compute_journal_id             :469-487
//   _compute_company_id             :490-493
//   _compute_payment_method_line_id :632-649
//
// Recordsets, company-dependent properties, searches and sequences stay with
// the caller: these functions only decide a field value.

import type { JournalType, PaymentState } from './types';

// ---------------------------------------------------------------------------
// _compute_name (account_payment.py:452-461)
// ---------------------------------------------------------------------------

export interface PaymentNameInput {
  /** `payment.id` is truthy; a new record's NewId is too. */
  readonly hasId: boolean;
  /** `payment.name` before the compute; null is Odoo False. */
  readonly name: string | null;
  readonly hasMove: boolean;
  /** `payment.move_id.name`. */
  readonly moveName: string | null;
  readonly state: PaymentState;
}

export interface PaymentNameResult {
  /** The value the compute would leave; null is Odoo False or a pending sequence. */
  readonly name: string | null;
  /** True when Odoo would call ir.sequence next_by_code('account.payment'). */
  readonly needsSequence: boolean;
}

/**
 * _compute_name (account_payment.py:452-461): a paid or reconciled payment
 * with no name, or a name that differs from its move's, takes the move name,
 * or the next `account.payment` sequence when the move has none. The sequence
 * is a database side effect and stays with the caller.
 */
export function computePaymentName(input: PaymentNameInput): PaymentNameResult {
  const stale = !input.name || (input.hasMove && input.name !== input.moveName);
  if (!input.hasId || !stale || (input.state !== 'paid' && input.state !== 'reconciled')) {
    return { name: input.name, needsSequence: false };
  }
  if (input.moveName) {
    return { name: input.moveName, needsSequence: false };
  }
  return { name: null, needsSequence: true };
}

// ---------------------------------------------------------------------------
// _compute_commercial_partner_id (account_payment.py:464-466)
// ---------------------------------------------------------------------------

export interface PaymentPartnerRef {
  /** `partner.commercial_partner_id.id`; null when it is unset. */
  readonly commercialPartnerId: bigint | null;
}

/**
 * _compute_commercial_partner_id (account_payment.py:464-466): the commercial
 * entity of the payment's partner; an empty partner gives no value.
 */
export function computePaymentCommercialPartnerId(
  partner: PaymentPartnerRef | null,
): bigint | null {
  return partner?.commercialPartnerId ?? null;
}

// ---------------------------------------------------------------------------
// _compute_journal_id (account_payment.py:469-487)
// ---------------------------------------------------------------------------

export interface PaymentJournalCandidate {
  readonly id: bigint;
  /** `journal.company_id`; null is a shared journal (company_id False). */
  readonly companyId: bigint | null;
  readonly type: JournalType;
}

export interface PaymentJournalInput {
  /** `not payment._origin`: true for a new record. */
  readonly isNew: boolean;
  /** `payment.payment_type`, normalized to inbound/outbound like the source. */
  readonly paymentType: string;
  /** `payment.commercial_partner_id`; null when empty. */
  readonly commercialPartnerId: bigint | null;
  /**
   * `partner.with_company(company_id)[property_{type}_payment_method_line_id].journal_id`
   * for each type; null when the partner has no default.
   */
  readonly partnerDefaultJournalId?: {
    readonly inbound?: bigint | null;
    readonly outbound?: bigint | null;
  };
  readonly companyId: bigint | null;
  readonly envCompanyId: bigint;
  /** `payment.journal_id` before the compute. */
  readonly journalId: bigint | null;
  /** `payment.journal_id.company_id`; null when the journal is unset or shared. */
  readonly journalCompanyId: bigint | null;
  /** bank/cash/credit journals in account.journal `_order` (sequence, type, code). */
  readonly journals: readonly PaymentJournalCandidate[];
}

/**
 * _compute_journal_id (account_payment.py:469-487): a new payment takes the
 * partner's default payment method journal for its type when that journal is
 * set; otherwise an unset or other-company journal is replaced by the first
 * bank, cash or credit journal of the payment company (or the env company).
 * The journal search and the company-dependent partner property are the
 * caller's; `journals` is its ordered result.
 */
export function computePaymentJournalId(input: PaymentJournalInput): bigint | null {
  const paymentType =
    input.paymentType === 'inbound' || input.paymentType === 'outbound' ? input.paymentType : null;
  if (input.isNew && (input.commercialPartnerId != null || paymentType != null)) {
    // An empty partner has no company-dependent default property.
    const defaultJournalId =
      input.commercialPartnerId != null && paymentType
        ? (input.partnerDefaultJournalId?.[paymentType] ?? null)
        : null;
    if (defaultJournalId != null) {
      return defaultJournalId;
    }
  }
  const company = input.companyId ?? input.envCompanyId;
  if (input.journalId != null && company === input.journalCompanyId) {
    return input.journalId;
  }
  const journal = input.journals.find(
    (candidate) =>
      (candidate.companyId === company || candidate.companyId == null) &&
      (candidate.type === 'bank' || candidate.type === 'cash' || candidate.type === 'credit'),
  );
  return journal?.id ?? null;
}

// ---------------------------------------------------------------------------
// _compute_company_id (account_payment.py:490-493)
// ---------------------------------------------------------------------------

export interface PaymentCompanyInput {
  /** `payment.company_id`; null when unset. */
  readonly companyId: bigint | null;
  /** `payment.company_id.parent_ids`: the company and its ancestors (parent_path). */
  readonly companyParentIds: readonly bigint[];
  /** `payment.journal_id.company_id`; null when the journal is unset or shared. */
  readonly journalCompanyId: bigint | null;
  readonly envCompanyId: bigint;
  /** `(journal company or env company)._accessible_branches()`, in Odoo order. */
  readonly accessibleBranchIds: readonly bigint[];
}

/**
 * _compute_company_id (account_payment.py:490-493): the payment company must
 * be the journal's company or one of its descendants; otherwise it becomes the
 * first accessible branch of the journal's company (or the env company).
 * Returns null when no branch is accessible, which Odoo assigns as False.
 */
export function computePaymentCompanyId(input: PaymentCompanyInput): bigint | null {
  if (input.journalCompanyId != null && input.companyParentIds.includes(input.journalCompanyId)) {
    return input.companyId;
  }
  return input.accessibleBranchIds[0] ?? null;
}

// ---------------------------------------------------------------------------
// _compute_payment_method_line_id (account_payment.py:632-649)
// ---------------------------------------------------------------------------

export interface PaymentMethodLineRef {
  /** `line.id`; a new record has a NewId. */
  readonly id: bigint;
  /** `line._origin.id`; null for a new record with no stored origin. */
  readonly originId: bigint | null;
}

export interface PaymentMethodLineInput {
  readonly paymentType: string;
  /** `payment.available_payment_method_line_ids`, in order. */
  readonly available: readonly PaymentMethodLineRef[];
  /** `commercial_partner_id.property_inbound_payment_method_line_id.id`. */
  readonly inboundDefaultId: bigint | null;
  readonly outboundDefaultId: bigint | null;
  /** `payment.payment_method_line_id.id` before the compute. */
  readonly currentId: bigint | null;
}

/**
 * _compute_payment_method_line_id (account_payment.py:632-649): the partner's
 * default line for the payment type when available, else the current line,
 * else the first available line's stored origin, else no line.
 */
export function computePaymentMethodLineId(input: PaymentMethodLineInput): bigint | null {
  const availableIds = input.available.map((line) => line.id);
  if (
    input.paymentType === 'inbound' &&
    input.inboundDefaultId != null &&
    availableIds.includes(input.inboundDefaultId)
  ) {
    return input.inboundDefaultId;
  }
  if (
    input.paymentType === 'outbound' &&
    input.outboundDefaultId != null &&
    availableIds.includes(input.outboundDefaultId)
  ) {
    return input.outboundDefaultId;
  }
  if (input.currentId != null && availableIds.includes(input.currentId)) {
    return input.currentId;
  }
  return input.available[0]?.originId ?? null;
}
