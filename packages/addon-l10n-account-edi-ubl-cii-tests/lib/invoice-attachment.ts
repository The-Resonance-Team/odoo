// Port of _assert_invoice_attachment of Odoo 20
// l10n_account_edi_ubl_cii_tests/tests/common.py:196-219:
// the generated attachment XML is compared with an expected fixture after
// adapting the fixture to the installed modules and applying the test xpaths.
//
// The attachment record and the file reads are the caller's: this function
// takes both XML documents as text.

import { adaptExpectedEtreeToInstalledModules } from './expected-etree';
import { compareXmlTrees } from './xml-compare';
import type { XmlMismatch } from './xml-compare';
import { applyXpathSpecs, parseXpathSpecs } from './xpath';
import { parseXml } from './xml';

export interface InvoiceAttachmentInput {
  /** attachment.raw.content of the generated document. */
  readonly actualXml: string;
  /** The expected fixture file. */
  readonly expectedXml: string;
  /** The xpaths string of the test, or null/undefined for no patch. */
  readonly xpaths?: string | null;
  readonly l10nFrPdpInstalled?: boolean;
}

export interface InvoiceAttachmentCheck {
  readonly ok: boolean;
  readonly mismatches: readonly XmlMismatch[];
  /** Set when the xpaths could not be applied; mismatches is then empty. */
  readonly xpathError?: string;
}

/**
 * _assert_invoice_attachment without the attachment and file plumbing:
 * parse both documents, adapt the expected tree, apply the xpaths and compare.
 */
export function checkInvoiceAttachment(input: InvoiceAttachmentInput): InvoiceAttachmentCheck {
  const actual = parseXml(input.actualXml);
  const expectedFixture = parseXml(input.expectedXml);
  let expected = adaptExpectedEtreeToInstalledModules(expectedFixture, {
    l10nFrPdpInstalled: input.l10nFrPdpInstalled ?? false,
  });
  if (input.xpaths) {
    const applied = applyXpathSpecs(expected, parseXpathSpecs(input.xpaths));
    if (!applied.ok) {
      return { ok: false, mismatches: [], xpathError: applied.message };
    }
    expected = applied.tree;
  }
  const mismatches = compareXmlTrees(actual, expected);
  return { ok: mismatches.length === 0, mismatches };
}
