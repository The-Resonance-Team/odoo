/**
 * Proof-of-issuance selections and decisions of l10n_kr.
 *
 * Odoo sources: res_partner.py:4-26 (the shared selection, the partner default
 * and _commercial_fields) and account_move.py:10-42 (the move selection, the
 * compute and the tax-lock write guard). ORM fields, recordsets and the
 * actual lock-date check are not ported; the pure decisions are.
 */

export interface KrSelectionEntry<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

/**
 * L10N_KR_ISSUANCE_TYPES (res_partner.py:4-10): the partner default list, in
 * Odoo order. The labels are the en_US source strings.
 */
export const L10N_KR_ISSUANCE_TYPES = [
  { value: 'tax_invoice', label: 'Tax Invoice' },
  { value: 'tax_exempt_invoice', label: 'Tax-exempt Invoice' },
  { value: 'card_payment', label: 'Credit Card' },
  { value: 'cash_receipt', label: 'Cash Receipt' },
  { value: 'other', label: 'Other' },
] as const satisfies readonly KrSelectionEntry<string>[];

export type KrIssuanceType = (typeof L10N_KR_ISSUANCE_TYPES)[number]['value'];

/**
 * The account.move selection (account_move.py:10-13): the shared list plus
 * purchaser_tax_invoice, which only ever exists on a move.
 */
export const L10N_KR_MOVE_ISSUANCE_TYPES = [
  ...L10N_KR_ISSUANCE_TYPES,
  { value: 'purchaser_tax_invoice', label: 'Tax Invoice issued by Purchaser' },
] as const satisfies readonly KrSelectionEntry<string>[];

export type KrMoveIssuanceType = (typeof L10N_KR_MOVE_ISSUANCE_TYPES)[number]['value'];

/** True when a value belongs to the move selection (the partner list is a subset). */
export function isKrMoveIssuanceType(value: string): value is KrMoveIssuanceType {
  return L10N_KR_MOVE_ISSUANCE_TYPES.some((entry) => entry.value === value);
}

/** True when a value is a partner default (the shared list, never purchaser_tax_invoice). */
export function isKrIssuanceType(value: string): value is KrIssuanceType {
  return L10N_KR_ISSUANCE_TYPES.some((entry) => entry.value === value);
}

/** The label of a selection value, or null for an unknown/empty value. */
export function krIssuanceLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return L10N_KR_MOVE_ISSUANCE_TYPES.find((entry) => entry.value === value)?.label ?? null;
}

/**
 * _commercial_fields (res_partner.py:22-26): the KR field is appended after
 * the fields super() returns; the caller passes them in.
 */
export function krCommercialFields(superFields: readonly string[] = []): readonly string[] {
  return [...superFields, 'l10n_kr_default_issuance_type'];
}

export interface KrMoveIssuanceInput {
  /** account.move.country_code: the company's fiscal country code. */
  readonly countryCode: string | null | undefined;
  /** commercial_partner_id.l10n_kr_default_issuance_type (Odoo False when unset). */
  readonly commercialPartnerDefault: KrIssuanceType | null | undefined;
}

/**
 * _compute_l10n_kr_issuance_type (account_move.py:28-34): a KR move takes the
 * commercial partner's default; any other country clears it. Returns null for
 * Odoo's False.
 */
export function krMoveIssuanceType(input: KrMoveIssuanceInput): KrIssuanceType | null {
  if (input.countryCode !== 'KR') return null;
  return input.commercialPartnerDefault ?? null;
}

/**
 * The write guard's selection (account_move.py:36-42): only a real change of
 * the proof of issuance triggers the tax-lock-date check, and writing the same
 * value is not a change.
 */
export function krIssuanceChangeNeedsTaxLockCheck(
  current: KrMoveIssuanceType | null | undefined,
  next: KrMoveIssuanceType | null | undefined,
): boolean {
  return (current ?? null) !== (next ?? null);
}
