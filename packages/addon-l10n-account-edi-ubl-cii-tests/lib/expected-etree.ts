// Port of the expected-XML adaptation hook of Odoo 20
// l10n_account_edi_ubl_cii_tests:
//   common.py _adapt_expected_etree_to_installed_modules :192-194 (base hook)
//   test_xml_cii_fr.py _adapt_expected_etree_to_installed_modules :120-126
//
// The l10n_fr_pdp module adds the PMT/PMD/AAB notes to the exported Factur-X.
// When it is not installed, the expected file must drop them before the
// comparison. Odoo mutates the tree; the port returns a copy.

import type { XmlElement } from './xml';
import { cloneXml, findAllByLocalName, findChildText, removeXmlNode } from './xml-tree';

export interface InstalledModules {
  readonly l10nFrPdpInstalled: boolean;
}

/** The notes l10n_fr_pdp adds, dropped from the expected tree when it is missing. */
export const L10N_FR_PDP_NOTE_SUBJECT_CODES: readonly string[] = ['PMT', 'PMD', 'AAB'];

/**
 * _adapt_expected_etree_to_installed_modules: the base hook does nothing, the
 * French CII test removes every IncludedNote whose SubjectCode belongs to
 * l10n_fr_pdp when that module is not installed.
 */
export function adaptExpectedEtreeToInstalledModules(
  tree: XmlElement,
  modules: InstalledModules,
): XmlElement {
  const adapted = cloneXml(tree);
  if (modules.l10nFrPdpInstalled) {
    return adapted;
  }
  const excluded = new Set(L10N_FR_PDP_NOTE_SUBJECT_CODES);
  for (const note of findAllByLocalName(adapted, 'IncludedNote')) {
    const subjectCode = findChildText(note, 'SubjectCode');
    if (subjectCode !== null && excluded.has(subjectCode)) {
      removeXmlNode(note);
    }
  }
  return adapted;
}
