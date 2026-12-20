import type { PlVerificationStatus } from './payment-check';
import { stripPlPrefix } from './verification-response';

/**
 * Pure planning helpers of the Polish bank-account verification
 * (models/bank_account_verification.py). The database search/create/write
 * orchestration of _l10n_pl_get_verification (:114-262) stays out of scope;
 * these functions are its decision steps.
 */

/** Partners sent to the API, with the VAT number that must be non-empty. */
export interface PlPartnerVat {
  readonly id: string;
  readonly vat: string;
}

export interface PlVerificationEndpoint {
  readonly endpoint: string;
  readonly partnerIds: readonly string[];
}

/** The API accepts 30 VAT numbers per request (bank_account_verification.py:177-180). */
export const PL_VERIFICATION_BATCH_SIZE = 30;

/**
 * bank_account_verification.py:177-183: chunk the partners by 30 and build
 * one endpoint per chunk, stripping the optional pl/PL VAT prefix. Odoo works
 * on a recordset (duplicates collapse) and keeps recordset order; this port
 * deduplicates by id in first-seen order for the same result.
 */
export function verificationEndpoints(
  partners: readonly PlPartnerVat[],
): readonly PlVerificationEndpoint[] {
  const seen = new Set<string>();
  const unique: PlPartnerVat[] = [];
  for (const partner of partners) {
    if (seen.has(partner.id)) continue;
    seen.add(partner.id);
    unique.push(partner);
  }
  const endpoints: PlVerificationEndpoint[] = [];
  for (let start = 0; start < unique.length; start += PL_VERIFICATION_BATCH_SIZE) {
    const chunk = unique.slice(start, start + PL_VERIFICATION_BATCH_SIZE);
    endpoints.push({
      endpoint: `/search/nips/${chunk.map((partner) => stripPlPrefix(partner.vat)).join(',')}`,
      partnerIds: chunk.map((partner) => partner.id),
    });
  }
  return endpoints;
}

/**
 * bank_account_verification.py:328-330 (_get_partner_from_identifier): a VAT
 * number is searched as given and with a lower- or upper-case pl prefix,
 * limit 1. Which partner wins is the database _order's job, so this port stops
 * at the candidate list.
 */
export function vatIdentifierCandidates(identifier: string): readonly string[] {
  return [identifier, `pl${identifier}`, `PL${identifier}`];
}

/** A partner bank as _get_creation_vals reads it (bank_account_verification.py:305-312). */
export interface PlVerificationCreationBank {
  readonly id: string;
  readonly sanitizedAccountNumber: string;
  readonly partnerId: string;
  readonly partnerVat: string | null;
}

/** A partner without bank account (:314-321). */
export interface PlVerificationCreationPartner {
  readonly id: string;
  readonly vat: string | null;
}

export interface PlVerificationCreationInput {
  readonly status: PlVerificationStatus;
  readonly partnerBanks?: readonly PlVerificationCreationBank[];
  readonly partners?: readonly PlVerificationCreationPartner[];
  /** API timestamp; null means "now", supplied by the caller as `now`. */
  readonly timestamp?: Date | null;
  readonly requestId?: string | null;
}

/** One l10n_pl.bank.account.verification row to write. */
export interface PlVerificationValues {
  readonly verificationStatus: string;
  readonly verificationTimestamp: Date;
  readonly verificationRequestId: string | null;
  readonly partnerBankId: string | null;
  readonly partnerBankAccountNumber: string | null;
  readonly partnerId: string;
  readonly partnerVat: string | null;
}

/**
 * bank_account_verification.py:294-326 (_get_creation_vals): one row per bank
 * account, or per partner when the partner has no bank account (the two lists
 * are exclusive, as Odoo asserts).
 */
export function creationValues(
  input: PlVerificationCreationInput,
  now: Date,
): readonly PlVerificationValues[] {
  const partnerBanks = input.partnerBanks ?? [];
  const partners = input.partners ?? [];
  if (partnerBanks.length > 0 && partners.length > 0) {
    throw new Error('partners should be filled only for partners without bank accounts');
  }
  const timestamp = input.timestamp ?? now;
  const requestId = input.requestId ?? null;
  const values: PlVerificationValues[] = [];
  for (const bank of partnerBanks) {
    values.push({
      verificationStatus: input.status,
      verificationTimestamp: timestamp,
      verificationRequestId: requestId,
      partnerBankId: bank.id,
      partnerBankAccountNumber: bank.sanitizedAccountNumber,
      partnerId: bank.partnerId,
      partnerVat: bank.partnerVat,
    });
  }
  for (const partner of partners) {
    values.push({
      verificationStatus: input.status,
      verificationTimestamp: timestamp,
      verificationRequestId: requestId,
      partnerBankId: null,
      partnerBankAccountNumber: null,
      partnerId: partner.id,
      partnerVat: partner.vat,
    });
  }
  return values;
}

/** An existing verification row as the merge step reads it (:239-255). */
export interface PlExistingVerification {
  readonly id: string;
  readonly verificationStatus: string;
  readonly partnerBankAccountNumber: string | null;
  readonly partnerVat: string | null;
}

export interface PlVerificationUpdate {
  readonly id: string;
  readonly values: PlVerificationValues;
}

export interface PlVerificationWritePlan {
  readonly updates: readonly PlVerificationUpdate[];
  readonly creates: readonly PlVerificationValues[];
}

/**
 * The statuses the merge step retries, verbatim from
 * bank_account_verification.py:240. Note 'partner_not_found': the selection
 * value is 'not_found_partner', so this entry never matches and a failed
 * "partner not found" verification is skipped instead of updated, exactly as
 * in Odoo.
 */
export const PL_FAILED_VERIFICATION_STATUSES: readonly string[] = [
  'incomplete_partner',
  'partner_not_found',
  'error',
];

const verificationKey = (
  partnerBankAccountNumber: string | null,
  partnerVat: string | null,
): string => JSON.stringify([partnerBankAccountNumber, partnerVat]);

/**
 * bank_account_verification.py:239-255: an existing failed verification is
 * overwritten with the new result, an existing verification is kept, and
 * anything else is created. Odoo groups rows and writes to the whole group, so
 * every failed row of a key is updated; duplicates without an existing row are
 * all created (Odoo does not deduplicate `to_create`).
 */
export function planVerificationWrites(
  existing: readonly PlExistingVerification[],
  candidates: readonly PlVerificationValues[],
): PlVerificationWritePlan {
  const all = new Map<string, PlExistingVerification[]>();
  const failed = new Map<string, PlExistingVerification[]>();
  for (const row of existing) {
    const key = verificationKey(row.partnerBankAccountNumber, row.partnerVat);
    all.set(key, [...(all.get(key) ?? []), row]);
    if (PL_FAILED_VERIFICATION_STATUSES.includes(row.verificationStatus)) {
      failed.set(key, [...(failed.get(key) ?? []), row]);
    }
  }
  const updates: PlVerificationUpdate[] = [];
  const creates: PlVerificationValues[] = [];
  for (const values of candidates) {
    const key = verificationKey(values.partnerBankAccountNumber, values.partnerVat);
    const failedRows = failed.get(key) ?? [];
    if (failedRows.length > 0) {
      for (const row of failedRows) updates.push({ id: row.id, values });
      continue;
    }
    if ((all.get(key) ?? []).length > 0) continue;
    creates.push(values);
  }
  return { updates, creates };
}

/**
 * bank_account_verification.py:96-99: verification_date is the stored UTC
 * timestamp's date, kept as an ISO yyyy-mm-dd string for a Prisma date column.
 */
export function verificationDate(timestamp: Date): string {
  return timestamp.toISOString().slice(0, 10);
}

/**
 * bank_account_verification.py:101-106: the account number is written once, at
 * creation, so later changes of the bank account do not rewrite it.
 */
export function storedPartnerBankAccountNumber(
  current: string | null,
  sanitizedAccountNumber: string | null,
): string | null {
  return current ? current : sanitizedAccountNumber;
}

/**
 * bank_account_verification.py:108-112: the VAT number is written once, at
 * creation, so later changes of the partner do not rewrite it.
 */
export function storedPartnerVat(current: string | null, partnerVat: string | null): string | null {
  return current ? current : partnerVat;
}
