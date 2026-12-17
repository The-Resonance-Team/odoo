// Pure port of the account.move.send EDI attachment selection of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_move_send.py:7-12
//
// The extra attachments of a move keep only EDI attachments linked to a
// business record; an attachment without res_model or res_id is dropped.

export interface MailAttachmentRef {
  readonly id: string;
  readonly resModel?: string | false | null;
  readonly resId?: string | number | false | null;
}

/**
 * _get_mail_attachment_from_doc (account_move_send.py:7-12): the attachment
 * when it is linked to a record, otherwise nothing.
 */
export function getMailAttachmentFromDoc(
  attachment: MailAttachmentRef | null,
): MailAttachmentRef | null {
  if (!attachment || !attachment.resModel || !attachment.resId) {
    return null;
  }
  return attachment;
}
