// Pure port of the Slovenian structured payment references of l10n_si.
//
// Source: odoo-old/addons/l10n_si/models/account_move.py:32-76 (Odoo 20 @
// 67611077d3ee). The builder is shared by the two reference types Odoo
// dispatches through _get_invoice_computed_reference
// (account/models/account_move.py:4550-4558): `_get_invoice_reference_si_partner`
// and `_get_invoice_reference_si_invoice`. Recordsets, ensure_one and the
// journal/model dispatch stay in the caller.

/** The `si` value l10n_si adds to account.journal.invoice_reference_model. */
export const SI_INVOICE_REFERENCE_MODEL = 'si';

/** Its selection label (models/account_journal.py:8-10). */
export const SI_INVOICE_REFERENCE_LABEL = 'Slovenian 01 (SI01 25-1235-8403)';

/** An Odoo database id, as Prisma returns it (BigInt) or as a JS number. */
export type SiRecordId = number | bigint;

export interface SiReferenceInput {
  /** account.journal id: the P1 segment (_build_invoice_reference p1). */
  readonly journalId: SiRecordId;
  /** invoice_date.year: P2 is its last two digits. */
  readonly invoiceYear: number;
  /** The P3 segment: partner id, or the invoice sequence digits. */
  readonly p3: string;
}

/**
 * The MOD 11 check digit of account_move.py:70-75. Weights 2..13 are applied
 * to the digits right to left; a raw result of 10 or 11 becomes 0. When there
 * are more than 12 digits the Python zip truncates to the 12 weights, so the
 * leftmost extra digits do not contribute; the loop keeps that behavior.
 */
export function siReferenceCheckDigit(digits: string): number {
  const weights = Array.from({ length: 12 }, (_, index) => index + 2);
  const reversed = [...digits].reverse();
  let weightedSum = 0;
  for (let index = 0; index < Math.min(reversed.length, weights.length); index += 1) {
    weightedSum += Number(reversed[index]) * (weights[index] as number);
  }
  const checkDigit = 11 - (weightedSum % 11);
  return checkDigit === 10 || checkDigit === 11 ? 0 : checkDigit;
}

/**
 * _build_invoice_reference (account_move.py:64-76): `SI01 P1-P2-P3K`.
 *
 * The code, not the docstring, is the reference: P1 is the journal id, P2 the
 * last two digits of the invoice year and P3 the caller's value. Python's
 * `d.isdigit()` is modelled for ASCII digits, which is all the numeric
 * segments can contain. The result is a Model 01 reference accepted by
 * is_valid_structured_reference_si (account/tools/structured_reference.py:126-168).
 */
export function buildSiReference(input: SiReferenceInput): string {
  const referenceBase = `${input.journalId}-${String(input.invoiceYear).slice(-2)}-${input.p3}`;
  const digits = [...referenceBase].filter((char) => char >= '0' && char <= '9').join('');
  return `SI01 ${referenceBase}${siReferenceCheckDigit(digits)}`;
}

export interface SiPartnerReferenceInput {
  readonly partnerId: SiRecordId;
  readonly journalId: SiRecordId;
  readonly invoiceYear: number;
}

/**
 * _get_invoice_reference_si_partner (account_move.py:32-45): P3 is the partner
 * id. Despite the docstring's P1/P2/P3 description, _build_invoice_reference
 * puts the journal id first and the year second.
 */
export function siPartnerReference(input: SiPartnerReferenceInput): string {
  return buildSiReference({
    journalId: input.journalId,
    invoiceYear: input.invoiceYear,
    p3: String(input.partnerId),
  });
}

export interface SiInvoiceReferenceInput {
  /** account.move.name, e.g. `INV/2025/00042`. */
  readonly name: string | null | undefined;
  readonly journalId: SiRecordId;
  readonly invoiceYear: number;
}

/**
 * _get_invoice_reference_si_invoice (account_move.py:47-62): P3 is the trailing
 * digit run of the move name with leading zeros removed (`int()` then `str()`),
 * or '0' when the name has no trailing digits. The zeros are stripped as text
 * so a digit run longer than Number.MAX_SAFE_INTEGER keeps its exact value.
 */
export function siInvoiceReference(input: SiInvoiceReferenceInput): string {
  const match = /(\d+)$/.exec(input.name ?? '');
  const p3 = match ? (match[1] as string).replace(/^0+(?=\d)/, '') : '0';
  return buildSiReference({
    journalId: input.journalId,
    invoiceYear: input.invoiceYear,
    p3,
  });
}
