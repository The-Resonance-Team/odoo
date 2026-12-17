// Pure ports of the account.edi.document processing decisions of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_edi_document.py
//   DEFAULT_BLOCKING_LEVEL                        :11
//   account.edi.document._compute_edi_content      :46-59
//   account.edi.document._prepare_jobs             :68-101
//   _postprocess_post_edi_results                  :112-136
// The cancel flow lives in edi-cancel.ts and the mailing selection in
// edi-mailing.ts.
//
// The functions take plain values: no recordset, ORM, database or access.
// They return plans (values to write, ids to unlink) instead of writing.

import type { BlockingLevel, EdiDocumentState } from './edi-state';

export const DEFAULT_BLOCKING_LEVEL: BlockingLevel = 'error';

export interface EdiJobDocument {
  readonly id: string;
  readonly state: 'to_send' | 'to_cancel';
  readonly blockingLevel?: BlockingLevel | false | null;
  readonly formatId: string;
  readonly companyId: string;
  readonly moveId: string;
  /** `move_applicability[edi_flow]`: the method to call, or null. */
  readonly methodToCall: string | null;
  /**
   * `move_applicability[edi_flow + '_batching'](move)` resolved to values.
   * null or undefined means no custom batching: the move id joins the key.
   * An empty array means the documents batch together.
   */
  readonly batchingKey?: readonly (string | number)[] | null;
}

export interface EdiJob {
  readonly documentIds: readonly string[];
  readonly methodToCall: string | null;
}

/**
 * _prepare_jobs (account_edi_document.py:68-101): documents are batched by
 * (format, state, company, custom batching key or move id), posting flow
 * first and cancelling flow second, in document order. Documents blocked by
 * an error are skipped.
 */
export function planEdiJobs(documents: readonly EdiJobDocument[]): EdiJob[] {
  const jobs = new Map<string, { documentIds: string[]; methodToCall: string | null }>();
  const flows = [
    ['to_send', 'post'],
    ['to_cancel', 'cancel'],
  ] as const;
  for (const [state] of flows) {
    const documentsForState = documents.filter(
      (document) => document.state === state && document.blockingLevel !== 'error',
    );
    for (const document of documentsForState) {
      const batchingKey = [
        document.formatId,
        state,
        document.companyId,
        ...(document.batchingKey ?? [document.moveId]),
      ];
      const key = JSON.stringify(batchingKey);
      let job = jobs.get(key);
      if (!job) {
        job = { documentIds: [], methodToCall: document.methodToCall };
        jobs.set(key, job);
      }
      job.documentIds.push(document.id);
    }
  }
  return [...jobs.values()].map(({ documentIds, methodToCall }) => ({
    documentIds,
    methodToCall,
  }));
}

export interface EdiContentInput {
  readonly state: EdiDocumentState | false;
  /** `edi_format_id._check_move_configuration(move)`. */
  readonly configErrors?: readonly string[] | null;
  /** `move_applicability['edi_content'](move)` resolved, when it exists. */
  readonly applicabilityContent?: string | null;
}

export type EdiContent =
  | { readonly source: 'empty'; readonly content: '' }
  | { readonly source: 'config-errors'; readonly content: string }
  | { readonly source: 'applicability'; readonly content: string };

/**
 * _compute_edi_content (account_edi_document.py:46-59): only a document to
 * send or to cancel has content. Configuration errors win and are joined by
 * newlines; otherwise the format's applicabiity content is used when truthy.
 * Odoo stores the result as bytes; the text itself is returned here.
 */
export function computeEdiContent(input: EdiContentInput): EdiContent {
  if (input.state === 'to_send' || input.state === 'to_cancel') {
    const configErrors = input.configErrors ?? [];
    if (configErrors.length > 0) {
      return { source: 'config-errors', content: configErrors.join('\n') };
    }
    if (input.applicabilityContent) {
      return { source: 'applicability', content: input.applicabilityContent };
    }
  }
  return { source: 'empty', content: '' };
}

export interface EdiAttachmentRef {
  readonly id: string;
  readonly resModel?: string | false | null;
  readonly resId?: string | number | false | null;
}

export interface EdiProcessDocument {
  readonly id: string;
  readonly moveId: string;
  readonly attachment: EdiAttachmentRef | null;
}

export interface EdiMoveResult {
  readonly attachmentId?: string | null;
  readonly success?: boolean;
  readonly error?: string | false;
  readonly blockingLevel?: BlockingLevel | false;
}

export interface EdiDocumentWrite {
  readonly documentId: string;
  /** `attachment_id` to set, when the result carries an attachment. */
  readonly attachmentId?: string | null;
  /** Old attachment without a business link, to unlink after the writes. */
  readonly unlinkOldAttachmentId?: string;
  readonly values: {
    readonly state?: 'sent';
    readonly error: string | false;
    readonly blockingLevel: BlockingLevel | false;
  };
}

/**
 * _postprocess_post_edi_results (account_edi_document.py:112-136): a success
 * marks the document sent and clears the error; any other result stores the
 * error and its blocking level, defaulting to 'error' only when the result has
 * an error key. A replaced attachment is unlinked when it has no res_model or
 * res_id.
 */
export function postprocessPostEdiResults(
  documents: readonly EdiProcessDocument[],
  ediResult: ReadonlyMap<string, EdiMoveResult>,
): EdiDocumentWrite[] {
  return documents.map((document) => {
    const moveResult = ediResult.get(document.moveId) ?? {};
    const attachmentId = moveResult.attachmentId ?? undefined;
    const oldAttachment = document.attachment;
    const unlinkOldAttachmentId =
      moveResult.attachmentId && oldAttachment && (!oldAttachment.resModel || !oldAttachment.resId)
        ? oldAttachment.id
        : undefined;
    if (moveResult.success === true) {
      return {
        documentId: document.id,
        attachmentId,
        unlinkOldAttachmentId,
        values: { state: 'sent', error: false, blockingLevel: false },
      };
    }
    return {
      documentId: document.id,
      attachmentId,
      unlinkOldAttachmentId,
      values: {
        error: moveResult.error ?? false,
        blockingLevel:
          'error' in moveResult
            ? moveResult.blockingLevel === undefined
              ? DEFAULT_BLOCKING_LEVEL
              : moveResult.blockingLevel
            : false,
      },
    };
  });
}
