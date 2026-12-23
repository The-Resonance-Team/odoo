// Port of the attachment checks of Odoo 20 l10n_account_edi_ubl_cii_tests:
//   common.py _test_encoding_in_attachment :257-262
//   the attachment-name suffix checks, e.g. test_xml_ubl_be.py :229
//
// The attachment itself is plain data here: a name and its content.

/** The XML declaration Odoo asserts on a generated UBL/CII attachment. */
export const XML_UTF8_DECLARATION = "<?xml version='1.0' encoding='UTF-8'?>";

export interface AttachmentContent {
  readonly name: string;
  /** ir.attachment.raw: bytes in Odoo, bytes or text here. */
  readonly content: string | Uint8Array;
}

export interface AttachmentEncodingCheck {
  /** filename in attachment.name. */
  readonly nameMatches: boolean;
  /** The UTF-8 XML declaration is present in the content. */
  readonly hasUtf8Declaration: boolean;
}

/** attachment.name[-n:] == suffix, as the export tests assert it. */
export function attachmentNameEndsWith(name: string, suffix: string): boolean {
  return name.endsWith(suffix);
}

/**
 * _test_encoding_in_attachment (common.py:257-262): the filename is part of the
 * attachment name and the content carries the UTF-8 XML declaration.
 */
export function checkAttachmentEncoding(
  attachment: AttachmentContent,
  filename: string,
): AttachmentEncodingCheck {
  const content =
    typeof attachment.content === 'string'
      ? attachment.content
      : new TextDecoder().decode(attachment.content);
  return {
    nameMatches: attachment.name.includes(filename),
    hasUtf8Declaration: content.includes(XML_UTF8_DECLARATION),
  };
}
