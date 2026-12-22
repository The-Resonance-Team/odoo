// TicketBAI invoice sequence and number extraction.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:781-817.

/**
 * `_get_tbai_seq_from_name` (l10n_es_edi_tbai_document.py:798-812): the
 * TicketBAI `SerieFactura` (max 20 chars) and `NumFactura` from an invoice
 * name.
 *
 * Odoo reads `seq_length` from `sequence.mixin._get_sequence_format_param`;
 * that parser is not ported here, so the caller may supply the length and it
 * otherwise defaults to the length of the last digit run, which is the same
 * value for the names in the TicketBAI samples (`INV/01`, `RINV/2020/00001`).
 * A name without digits raises, like Odoo's `[-1]` index on an empty list.
 */
export function tbaiSeqFromName(input: {
  name: string;
  seqLength?: number;
  isTestEnv?: boolean;
}): [sequence: string, number: string] {
  const matches = [...input.name.matchAll(/\d+/g)];
  const matching = matches[matches.length - 1];
  if (!matching || matching.index === undefined) {
    throw new Error(`No number found in invoice name ${JSON.stringify(input.name)}`);
  }
  const sequencePrefix = input.name.slice(0, matching.index);
  const sequenceNumber = Number.parseInt(matching[0], 10);
  const seqLength = input.seqLength ?? matching[0].length;
  const number = String(sequenceNumber).padStart(seqLength, '0');

  let sequence = sequencePrefix.replace(/\/+$/, '');
  // Remove forbidden characters, then collapse whitespace (document:806-810).
  sequence = sequence.replace(/[^0-9A-Za-z._\-/]+/g, '');
  sequence = sequence.replace(/\s+/g, ' ');
  sequence += input.isTestEnv ? 'TEST' : '';
  return [sequence.slice(-20), number];
}

/**
 * `_get_tbai_sequence_and_number` (l10n_es_edi_tbai_document.py:814-817): the
 * sequence and number of this document's own invoice name.
 */
export function tbaiSequenceAndNumber(
  name: string,
  options: { seqLength?: number; isTestEnv?: boolean } = {},
): [sequence: string, number: string] {
  return tbaiSeqFromName({ name, ...options });
}

/**
 * `_get_tbai_sequence_and_number_purchase` (l10n_es_edi_tbai_document.py:781-796):
 * for vendor bills the values come from the original TicketBAI XML when it can
 * be read (a cancellation), otherwise from the bill name: `TEST` in the test
 * environment and the last 20 characters of the name.
 */
export function purchaseSequenceAndNumber(input: {
  name: string;
  isTestEnv?: boolean;
  originalFromXml?: { sequence: string | null; number: string | null } | null;
}): [sequence: string, number: string] {
  const original = input.originalFromXml;
  if (original?.sequence && original.number) return [original.sequence, original.number];
  return [input.isTestEnv ? 'TEST' : '', input.name.slice(-20)];
}
