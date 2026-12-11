// Pure ports of the hr_fleet extension of ir.attachment.
// Source: odoo-old/addons/hr_fleet/models/ir_attachment.py
//   action_preview_attachment :9-14

export interface AttachmentPreviewAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'new';
}

/**
 * action_preview_attachment (:9-14): the URL action opening the attachment
 * content in a new window. Odoo's `%s` formatting renders a False name as
 * 'False'.
 */
export function computeAttachmentPreview(
  attachmentId: bigint,
  attachmentName: string | null,
): AttachmentPreviewAction {
  return {
    type: 'ir.actions.act_url',
    url: `/web/content/${attachmentId}/${attachmentName ?? 'False'}`,
    target: 'new',
  };
}
