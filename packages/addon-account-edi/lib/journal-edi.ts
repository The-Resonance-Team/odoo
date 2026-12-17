// Pure ports of the account.journal EDI selections of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_journal.py
//   account.journal.write                     :24-44
//   _compute_compatible_edi_ids               :46-52
//   _compute_edi_format_ids                   :54-83
//
// The SQL that collects the protected formats and the ORM writes are the
// caller's; the functions decide on already-collected values.

export interface JournalEdiDocument {
  readonly id: string;
  readonly formatId: string;
  readonly state: 'to_send' | 'to_cancel' | 'sent' | 'cancelled';
  readonly needsWebServices: boolean;
  readonly formatDisplayName: string;
}

export type JournalEdiWritePlan =
  | { readonly kind: 'noop' }
  | {
      readonly kind: 'blocked';
      readonly formatDisplayNames: readonly string[];
      readonly message: string;
    }
  | { readonly kind: 'unlink'; readonly documentIds: readonly string[] };

/**
 * account.journal.write (account_journal.py:24-44): when EDI formats are
 * removed from a journal, its pending documents for those formats block the
 * write if they need a web service; otherwise they are unlinked. Removing no
 * format is a noop. The message is Odoo's translated one, rendered here with
 * the format display names.
 */
export function planEdiFormatWrite(input: {
  readonly oldFormatIds: readonly string[];
  readonly newFormatIds: readonly string[];
  readonly documents: readonly JournalEdiDocument[];
}): JournalEdiWritePlan {
  // Odoo guards on `if vals.get('edi_format_ids')`: a many2many value is a
  // command list, truthy even for a clear ([(5,)] or [(6, 0, [])]), so the
  // protection also runs when every format is removed.
  const removedFormatIds = input.oldFormatIds.filter(
    (formatId) => !input.newFormatIds.includes(formatId),
  );
  const documents = input.documents.filter(
    (document) =>
      removedFormatIds.includes(document.formatId) &&
      (document.state === 'to_send' || document.state === 'to_cancel'),
  );
  if (documents.length === 0) {
    return { kind: 'noop' };
  }
  if (documents.some((document) => document.needsWebServices)) {
    const formatDisplayNames: string[] = [];
    for (const document of documents) {
      if (!formatDisplayNames.includes(document.formatDisplayName)) {
        formatDisplayNames.push(document.formatDisplayName);
      }
    }
    return {
      kind: 'blocked',
      formatDisplayNames,
      message: `Cannot deactivate (${formatDisplayNames.join(', ')}) on this journal because not all documents are synchronized`,
    };
  }
  return { kind: 'unlink', documentIds: documents.map((document) => document.id) };
}

export interface EdiFormatCompatibility {
  readonly id: string;
  readonly compatibleWithJournal: boolean;
  readonly enabledByDefaultOnJournal: boolean;
}

/**
 * _compute_compatible_edi_ids (account_journal.py:46-52): every format whose
 * _is_compatible_with_journal(journal) is true.
 */
export function computeCompatibleEdiIds(formats: readonly EdiFormatCompatibility[]): string[] {
  return formats.filter((format) => format.compatibleWithJournal).map((format) => format.id);
}

export interface EdiFormatSelection {
  readonly id: string;
  readonly compatibleWithJournal: boolean;
  readonly enabledByDefaultOnJournal: boolean;
}

/**
 * _compute_edi_format_ids (account_journal.py:54-83): a journal keeps the
 * compatible formats that are enabled by default or already selected, plus
 * the ones protected by pending documents. Odoo's recordset union also
 * deduplicates; the first occurrence order is kept.
 */
export function computeEdiFormatIds(input: {
  readonly formats: readonly EdiFormatSelection[];
  readonly journalFormatIds: readonly string[];
  readonly protectedFormatIds: readonly string[];
}): string[] {
  const enabled = input.formats
    .filter(
      (format) =>
        format.compatibleWithJournal &&
        (format.enabledByDefaultOnJournal || input.journalFormatIds.includes(format.id)),
    )
    .map((format) => format.id);
  const protectedFormats = input.journalFormatIds.filter((formatId) =>
    input.protectedFormatIds.includes(formatId),
  );
  const result: string[] = [];
  for (const formatId of [...enabled, ...protectedFormats]) {
    if (!result.includes(formatId)) {
      result.push(formatId);
    }
  }
  return result;
}
