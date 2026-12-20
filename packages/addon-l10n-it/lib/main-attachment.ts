// Main-attachment force decision of account.move in l10n_it.

/** MIME type of a signed XML (PKCS#7) e-invoice attachment. */
export const IT_PKCS7_MIME = 'application/pkcs7-mime';

/**
 * account.move._message_set_main_attachment_id
 * (addons/l10n_it/models/account_move.py:9-12): the current main attachment's
 * mimetype being application/pkcs7-mime forces the main-attachment update.
 * force is otherwise unchanged; the super call's attachment selection and its
 * filter_xml argument are not ported.
 */
export function itForceMainAttachment(mimetype: string | null | undefined, force = false): boolean {
  return force || mimetype === IT_PKCS7_MIME;
}
