// Pure port of the ir.attachment EDI unlink guard of Odoo 20.
// Source: odoo-old/addons/account_edi/models/ir_attachment.py:10-16
//
// The guard raises for an attachment linked to an EDI document whose format
// needs a web service: the document was sent to the government. The search
// and the unlink are the caller's.

export interface LinkedEdiFormat {
  readonly needsWebServices: boolean;
}

export type AttachmentUnlinkCheck =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly message: string };

/**
 * _unlink_except_government_document (ir_attachment.py:10-16): an attachment
 * referenced by a web-service EDI document cannot be unlinked.
 */
export function checkGovernmentDocumentUnlink(
  linkedFormats: readonly LinkedEdiFormat[],
): AttachmentUnlinkCheck {
  if (linkedFormats.some((format) => format.needsWebServices)) {
    return {
      allowed: false,
      message: "You can't unlink an attachment being an EDI document sent to the government.",
    };
  }
  return { allowed: true };
}
