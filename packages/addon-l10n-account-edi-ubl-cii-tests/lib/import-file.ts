// Port of the import-file description and AttachedDocument unwrapping of
// Odoo 20 account_edi_ubl_cii:
//   account_move._get_import_file_type          :214-242 (the descriptor reads)
//   account_move._ubl_parse_attached_document   :272-306
//
// The descriptor is the input of the already ported
// classifyUblCiiImportFileType in @odoo/addon-account-edi-ubl-cii.

import type { ImportFileDescriptor } from '@odoo/addon-account-edi-ubl-cii';

import type { XmlElement } from './xml';
import { XmlParseError, parseXml } from './xml';
import { findChildByLocalName, findChildText, localName } from './xml-tree';

const CII_ROOT_TAG =
  '{urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100}CrossIndustryInvoice';

/**
 * The XML reads of _get_import_file_type (account_move.py:214-242): the root
 * element decides AttachedDocument and CII, then the customization id and the
 * UBL version are read as direct children in any namespace.
 */
export function describeImportFile(tree: XmlElement): ImportFileDescriptor {
  return {
    isAttachedDocument: localName(tree.tag) === 'AttachedDocument',
    isCrossIndustryInvoice: tree.tag === CII_ROOT_TAG,
    customizationId: findChildText(tree, 'CustomizationID'),
    ublVersionId: findChildText(tree, 'UBLVersionID'),
  };
}

export interface AttachedDocumentContent {
  /** The embedded XML text, or null when nothing could be decoded. */
  readonly content: string | null;
  /** The parsed embedded document, or null when it is not valid XML. */
  readonly tree: XmlElement | null;
}

/**
 * _ubl_parse_attached_document (account_move.py:272-306): the original file
 * sits in the topmost Attachment, either base64 in
 * EmbeddedDocumentBinaryObject (mimeCode xml) or as CDATA in
 * ExternalReference/Description (MimeCode xml). Invalid base64 or XML is
 * suppressed and falls back to the other location.
 */
export function unwrapAttachedDocument(tree: XmlElement): AttachedDocumentContent {
  const attachment = findChildByLocalName(tree, 'Attachment');
  if (!attachment) {
    return { content: null, tree: null };
  }

  let content = '';
  const binaryData = findChildByLocalName(attachment, 'EmbeddedDocumentBinaryObject');
  if (binaryData && isXmlMimeType(binaryData.attrib.mimeCode)) {
    content = Buffer.from(binaryData.text ?? '', 'base64').toString('utf8');
    const parsed = tryParseXml(content);
    if (parsed) {
      return { content, tree: parsed };
    }
  }

  const externalReference = findChildByLocalName(attachment, 'ExternalReference');
  if (externalReference) {
    const description = findChildText(externalReference, 'Description');
    const mimeCode = findChildText(externalReference, 'MimeCode');
    if (description && isXmlMimeType(mimeCode ?? undefined)) {
      const text = description.trim();
      const parsed = tryParseXml(text);
      if (parsed) {
        return { content: text, tree: parsed };
      }
    }
  }

  return { content: content || null, tree: null };
}

function isXmlMimeType(mimeCode: string | undefined): boolean {
  return mimeCode === 'application/xml' || mimeCode === 'text/xml';
}

function tryParseXml(source: string): XmlElement | null {
  try {
    return parseXml(source);
  } catch (error) {
    if (error instanceof XmlParseError) {
      return null;
    }
    throw error;
  }
}
