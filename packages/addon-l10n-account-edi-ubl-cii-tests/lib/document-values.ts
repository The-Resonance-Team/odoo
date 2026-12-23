// Port of the direct XML value assertions of the Odoo 20 UBL/CII tests,
// e.g. test_xml_ubl_be.py :338-350 and test_xml_ubl_de.py :447-453:
//   xml_etree.find('{*}ProfileID').text
//   xml_etree.find('.//{*}Country/{*}IdentificationCode')
// The path subset is xml-path.ts; a missing element is Odoo's find() None.
//
// The currency reads the import xpaths of
// account_edi_xml_ubl_20.py:1165 and account_edi_xml_cii_facturx.py:313 through
// _import_currency (account_edi_common.py:849-863).

import type { XmlElement } from './xml';
import { parseXml } from './xml';
import { selectXmlNodes } from './xml-path';

export type DocumentValueExpectation =
  | { readonly path: string; readonly absent: true }
  | { readonly path: string; readonly present: true }
  | { readonly path: string; readonly expectedText: string };

export interface DocumentValueMismatch {
  readonly path: string;
  readonly message: string;
}

/** The first matching node's text, or null when absent, like lxml find(). */
export function documentValue(tree: XmlElement, path: string): string | null {
  const node = selectXmlNodes(tree, path)[0];
  return node ? node.text : null;
}

/** The document currency name read by the UBL or CII import xpath. */
export function documentCurrencyCode(tree: XmlElement): string | null {
  for (const path of ['.//{*}DocumentCurrencyCode', './/{*}InvoiceCurrencyCode']) {
    const value = selectXmlNodes(tree, path)[0]?.text;
    if (value) {
      return value.trim();
    }
  }
  return null;
}

/** Check Odoo's find().text assertions against a document. */
export function checkDocumentValues(
  xmlText: string,
  expectations: readonly DocumentValueExpectation[],
): DocumentValueMismatch[] {
  const tree = parseXml(xmlText);
  const mismatches: DocumentValueMismatch[] = [];
  for (const expectation of expectations) {
    const node = selectXmlNodes(tree, expectation.path)[0];
    if ('absent' in expectation) {
      if (node) {
        mismatches.push({
          path: expectation.path,
          message: `Expected no element matching "${expectation.path}"`,
        });
      }
    } else if ('present' in expectation) {
      if (!node) {
        mismatches.push({
          path: expectation.path,
          message: `Expected an element matching "${expectation.path}"`,
        });
      }
    } else if (!node) {
      mismatches.push({
        path: expectation.path,
        message: `Expected an element matching "${expectation.path}"`,
      });
    } else if ((node.text ?? '') !== expectation.expectedText) {
      mismatches.push({
        path: expectation.path,
        message: `Expected text "${expectation.expectedText}" at "${expectation.path}", got "${node.text ?? ''}"`,
      });
    }
  }
  return mismatches;
}
