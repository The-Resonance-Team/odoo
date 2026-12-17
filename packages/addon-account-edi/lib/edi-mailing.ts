// Pure port of the EDI attachment selection for mailing of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_edi_document.py
//   _filter_edi_attachments_for_mailing :254-282
//
// The mail composer and the attachment creation are the caller's.

export interface EdiMailingAttachment {
  readonly id: string;
  readonly name: string;
  readonly raw: string;
  readonly resModel?: string | false | null;
  readonly resId?: string | number | false | null;
}

export interface EdiMailingInput {
  readonly attachment: EdiMailingAttachment | null;
  /** `len(env.context['active_ids'])`. */
  readonly activeIdsCount: number;
}

export type EdiMailingAttachments =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'attachments';
      readonly attachments: readonly { readonly name: string; readonly raw: string }[];
    }
  | { readonly kind: 'attachment-ids'; readonly attachmentIds: readonly string[] };

/**
 * _filter_edi_attachments_for_mailing (account_edi_document.py:254-282): no
 * attachment, or one that is not linked to a business record, adds nothing.
 * In mass mail mode the name and raw content are returned; otherwise the
 * existing attachment id is linked to the wizard.
 */
export function filterEdiAttachmentsForMailing(input: EdiMailingInput): EdiMailingAttachments {
  const attachment = input.attachment;
  if (!attachment || !attachment.resModel || !attachment.resId) {
    return { kind: 'none' };
  }
  if (input.activeIdsCount > 1) {
    return {
      kind: 'attachments',
      attachments: [{ name: attachment.name, raw: attachment.raw }],
    };
  }
  return { kind: 'attachment-ids', attachmentIds: [attachment.id] };
}
