// Pure port of l10n_ec's invoice sequence decisions
// (addons/l10n_ec/models/account_move.py:160-204).
//
// The caller supplies the facts of one move; recordset loops, the SQL
// condition and super() dispatch are not ported.

/** Odoo Char unset value is False; Python's %s renders it 'False'. */
function pythonStr(value: string | false | null | undefined): string {
  if (value === false || value === null || value === undefined) return 'False';
  return value;
}

/** Python's %09d: the width includes a leading minus sign ('%09d' % -5 is '-00000005'). */
function pythonInt9(value: number): string {
  const truncated = Math.trunc(value);
  if (truncated < 0) return `-${String(-truncated).padStart(8, '0')}`;
  return String(truncated).padStart(9, '0');
}

export interface EcFormattedSequenceFacts {
  readonly docCodePrefix: string | false | null;
  readonly entity: string | false | null;
  readonly emission: string | false | null;
  /** Sequence number, 0 when omitted like Odoo's default argument. */
  readonly number?: number;
}

/**
 * _get_ec_formatted_sequence (account_move.py:160-166):
 * "%s %s-%s-%09d" % (doc_code_prefix, l10n_ec_entity, l10n_ec_emission, number).
 */
export function ecFormattedSequence(facts: EcFormattedSequenceFacts): string {
  return (
    `${pythonStr(facts.docCodePrefix)} ${pythonStr(facts.entity)}-` +
    `${pythonStr(facts.emission)}-${pythonInt9(facts.number ?? 0)}`
  );
}

export interface EcStartingSequenceFacts {
  readonly useDocuments: boolean;
  readonly companyCountryCode: string | null | undefined;
  /** Null when the move has no l10n_latam.document.type. */
  readonly documentType: {
    readonly docCodePrefix: string | false | null;
    readonly entity: string | false | null;
    readonly emission: string | false | null;
  } | null;
}

/**
 * _get_starting_sequence (account_move.py:168-177): with Ecuadorian documents,
 * a document type starts the EC format; every other case (including EC
 * documents without a type) returns null so the caller uses the base
 * sequence, as Odoo falls through to super().
 */
export function ecStartingSequence(facts: EcStartingSequenceFacts): string | null {
  if (!facts.useDocuments || facts.companyCountryCode !== 'EC' || !facts.documentType) {
    return null;
  }
  return ecFormattedSequence(facts.documentType);
}

export interface EcSkipFormatFacts {
  readonly countryCode: string | null | undefined;
  readonly documentTypeInternalType: string | null | undefined;
  readonly partnerCountryCode: string | null | undefined;
  readonly moveType: string;
  readonly journalType: string;
}

/**
 * _skip_format_document_number (account_move.py:191-204): an EC partner gets
 * the document-number format enforced; a non-EC partner on a vendor credit
 * note in a purchase journal may allocate any number. For a non-EC company
 * Odoo calls super() without returning it (always falsy in the latam base),
 * so this returns false there.
 */
export function ecSkipFormatDocumentNumber(facts: EcSkipFormatFacts): boolean {
  if (facts.countryCode !== 'EC') return false;
  return (
    (facts.documentTypeInternalType === 'credit_note' ||
      facts.documentTypeInternalType === 'debit_note') &&
    facts.partnerCountryCode !== 'EC' &&
    facts.moveType === 'in_refund' &&
    facts.journalType === 'purchase'
  );
}
