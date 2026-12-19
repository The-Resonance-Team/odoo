// Pure ports of the partner-bank decisions of the Odoo 20 payment register.
// Source: odoo-old/addons/account/wizard/account_payment_register.py
//   _get_batch_available_partner_banks  :261-272
//   _compute_available_partner_bank_ids :547-554
//   _compute_partner_bank_id           :556-567
//   _compute_show_require_partner_bank :604-613
//   _compute_trust_values              :417-446
//
// The functions decide ids and validation values; searches and record access
// are the caller's.

export interface PartnerBankRef {
  readonly id: bigint;
  /** `bank.company_id.id`; null when the bank is shared (company_id False). */
  readonly companyId: bigint | null;
}

export interface AvailablePartnerBankInput {
  readonly canEditWizard: boolean;
  /** The batch payment type, 'inbound' or 'outbound'. */
  readonly paymentType: string;
  /** `journal.bank_account_id.id`; null when the journal has no bank account. */
  readonly journalBankAccountId: bigint | null;
  /** `batch['lines'].partner_id.bank_ids`, in recordset order. */
  readonly partnerBankAccounts: readonly PartnerBankRef[];
  readonly companyId: bigint;
}

/**
 * _compute_available_partner_bank_ids (account_payment_register.py:547-554)
 * with _get_batch_available_partner_banks (:261-272): an editable wizard
 * offers the journal's bank account when receiving money, and the partner's
 * bank accounts of the company (or shared ones) when sending money. A
 * non-editable wizard assigns None. An empty result is an empty list.
 */
export function computeAvailablePartnerBankIds(
  input: AvailablePartnerBankInput,
): readonly bigint[] | null {
  if (!input.canEditWizard) {
    return null;
  }
  if (input.paymentType === 'inbound') {
    return input.journalBankAccountId == null ? [] : [input.journalBankAccountId];
  }
  return input.partnerBankAccounts
    .filter((bank) => bank.companyId == null || bank.companyId === input.companyId)
    .map((bank) => bank.id);
}

export interface PartnerBankIdInput {
  readonly canEditWizard: boolean;
  /** `batch['payment_values']['partner_bank_id']`; null when undetermined. */
  readonly batchPartnerBankId: bigint | null;
  /** `available_partner_bank_ids._origin.ids`, in order. */
  readonly availablePartnerBankIds: readonly bigint[];
}

/**
 * _compute_partner_bank_id (account_payment_register.py:556-567): an editable
 * wizard keeps the batch's bank account when it is still available, otherwise
 * it takes the first available one; a non-editable wizard assigns None.
 */
export function computePartnerBankId(input: PartnerBankIdInput): bigint | null {
  if (!input.canEditWizard) {
    return null;
  }
  if (
    input.batchPartnerBankId != null &&
    input.availablePartnerBankIds.includes(input.batchPartnerBankId)
  ) {
    return input.batchPartnerBankId;
  }
  return input.availablePartnerBankIds[0] ?? null;
}

export interface ShowRequirePartnerBankInput {
  /** `journal.type`. */
  readonly journalType: string;
  /** `payment_method_line.code`; null when no line is selected. */
  readonly paymentMethodCode: string | null;
  /** `account.payment._get_method_codes_using_bank_account()`. */
  readonly usingBankAccountCodes: readonly string[];
  /** `account.payment._get_method_codes_needing_bank_account()`. */
  readonly needingBankAccountCodes: readonly string[];
}

export interface ShowRequirePartnerBank {
  readonly show: boolean;
  readonly require: boolean;
}

/**
 * _compute_show_require_partner_bank (account_payment_register.py:604-613): a
 * cash journal never shows the bank account field; otherwise it is shown for
 * the methods that use a bank account and required for the methods that need
 * one.
 */
export function computeShowRequirePartnerBank(
  input: ShowRequirePartnerBankInput,
): ShowRequirePartnerBank {
  const code = input.paymentMethodCode;
  const show =
    input.journalType === 'cash'
      ? false
      : code != null && input.usingBankAccountCodes.includes(code);
  const require = code != null && input.needingBankAccountCodes.includes(code);
  return { show, require };
}

export interface PartnerBankTrust {
  readonly id: bigint;
  readonly allowOutPayment: boolean;
}

export interface BatchBankCheck {
  /** `batch['lines'].partner_id.ids`, unique in recordset order. */
  readonly partnerIds: readonly bigint[];
  /** `batch['lines'].ids`. */
  readonly lineIds: readonly bigint[];
  /** `_get_batch_account(batch)`; null when the batch has no account. */
  readonly batchAccount: PartnerBankTrust | null;
}

export interface PartnerBankTrustInput {
  readonly requirePartnerBankAccount: boolean;
  readonly groupPayment: boolean;
  /** `wizard.partner_bank_id` in edit mode; null when unset. */
  readonly selectedPartnerBank: PartnerBankTrust | null;
  readonly batches: readonly BatchBankCheck[];
  /** `_get_total_amounts_to_pay(batches)['lines'].ids`; used when not grouping. */
  readonly totalLineIds: readonly bigint[];
}

export interface PartnerBankTrustResult {
  readonly totalPaymentCount: number;
  readonly untrustedPaymentCount: number;
  readonly untrustedBankIds: readonly bigint[];
  readonly missingAccountPartnerIds: readonly bigint[];
}

/**
 * _compute_trust_values (account_payment_register.py:417-446): when the
 * selected method requires a bank account, every batch without one reports
 * its partners as missing, and every batch whose account does not allow
 * outgoing payments counts as untrusted (one payment per batch when grouped,
 * else one per batch line among the amounts to pay) and collects the account.
 */
export function checkPartnerBankTrust(input: PartnerBankTrustInput): PartnerBankTrustResult {
  const totalPaymentCount = input.groupPayment ? input.batches.length : input.totalLineIds.length;
  let untrustedPaymentCount = 0;
  const untrustedBankIds = new Set<bigint>();
  const missingAccountPartnerIds = new Set<bigint>();
  if (input.requirePartnerBankAccount) {
    for (const batch of input.batches) {
      const batchAccount = input.selectedPartnerBank ?? batch.batchAccount;
      if (!batchAccount) {
        for (const partnerId of batch.partnerIds) {
          missingAccountPartnerIds.add(partnerId);
        }
      } else if (!batchAccount.allowOutPayment) {
        untrustedPaymentCount += input.groupPayment
          ? 1
          : batch.lineIds.filter((lineId) => input.totalLineIds.includes(lineId)).length;
        untrustedBankIds.add(batchAccount.id);
      }
    }
  }
  return {
    totalPaymentCount,
    untrustedPaymentCount,
    untrustedBankIds: [...untrustedBankIds],
    missingAccountPartnerIds: [...missingAccountPartnerIds],
  };
}
