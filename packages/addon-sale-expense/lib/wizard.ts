// Pure ports of the expense attachment selection wizard.
// Source: odoo-old/addons/sale_expense/wizard/expense_attachment_selection_wizard.py
// (pinned 67611077d3ee)
//   _compute_selected_attachments :16-24
//   action_import_attachments     :26-49
// The wizard records, the access checks, the attachment create/copy and the
// message post stay in the caller.

/** One row of the wizard's Json selected_attachments. */
export interface SelectedAttachment {
  readonly id: bigint;
  readonly name: string | null;
  readonly selected: boolean;
}

/**
 * _compute_selected_attachments (:16-24): the not-yet-linked expense
 * attachments of the wizard's sale order, all selected. The attachment map is
 * `_get_expense_attachments_not_linked_yet()`'s result.
 */
export function computeSelectedAttachments(
  attachmentsByOrderId: ReadonlyMap<bigint, readonly (readonly [bigint, string | null])[]>,
  saleOrderId: bigint | null,
): SelectedAttachment[] {
  const attachments = saleOrderId === null ? [] : (attachmentsByOrderId.get(saleOrderId) ?? []);
  return attachments.map(([id, name]) => ({ id, name, selected: true }));
}

/** The ids of the rows checked in the wizard. */
export function getSelectedAttachmentIds(
  selectedAttachments: readonly SelectedAttachment[],
): bigint[] {
  return selectedAttachments.filter((attachment) => attachment.selected).map((a) => a.id);
}

export interface ImportAttachmentsValues {
  readonly selectedAttachments: readonly SelectedAttachment[];
  /** `self.sale_order_id.sudo().expense_ids.attachment_ids`, in recordset order. */
  readonly expenseAttachmentIds: readonly bigint[];
  /** `self.sale_order_id._name`. */
  readonly saleOrderModel: string;
  readonly saleOrderId: bigint;
}

export type ImportAttachmentsPlan =
  | { readonly action: 'error'; readonly error: 'no-attachment' }
  | {
      readonly action: 'import';
      /** The attachments to copy, in expense attachment order. */
      readonly attachmentIds: readonly bigint[];
      /** `copy_data` overrides for the new attachments. */
      readonly copyValues: { readonly res_model: string; readonly res_id: bigint };
    };

/**
 * action_import_attachments (:26-49): only attachments that are both selected
 * and linked to the order's expenses are copied onto the order; selecting
 * none (or only foreign ones) is Odoo's UserError. The intersection preserves
 * the expense attachment order (odoo/orm/models.py:6068-6079).
 */
export function planImportAttachments(values: ImportAttachmentsValues): ImportAttachmentsPlan {
  const selectedIds = new Set(getSelectedAttachmentIds(values.selectedAttachments));
  const attachmentIds = values.expenseAttachmentIds.filter((id) => selectedIds.has(id));
  if (attachmentIds.length === 0) {
    return { action: 'error', error: 'no-attachment' };
  }
  return {
    action: 'import',
    attachmentIds,
    copyValues: { res_model: values.saleOrderModel, res_id: values.saleOrderId },
  };
}
