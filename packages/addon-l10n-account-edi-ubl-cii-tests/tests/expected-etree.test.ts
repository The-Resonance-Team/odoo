import { describe, expect, test } from 'bun:test';

import { adaptExpectedEtreeToInstalledModules, findAllByLocalName, parseXml } from '../index';
import { readFixture } from './fixture';

const facturx = () => parseXml(readFixture('from_odoo/facturx_out_invoice.xml'));

describe('adaptExpectedEtreeToInstalledModules', () => {
  test('drops the l10n_fr_pdp notes when it is not installed', () => {
    const adapted = adaptExpectedEtreeToInstalledModules(facturx(), {
      l10nFrPdpInstalled: false,
    });
    const subjectCodes = findAllByLocalName(adapted, 'SubjectCode').map((node) => node.text);
    expect(subjectCodes).not.toContain('PMT');
    expect(subjectCodes).not.toContain('PMD');
    expect(subjectCodes).not.toContain('AAB');
    expect(findAllByLocalName(adapted, 'IncludedNote')).toHaveLength(1);
  });

  test('keeps every note when l10n_fr_pdp is installed', () => {
    const adapted = adaptExpectedEtreeToInstalledModules(facturx(), {
      l10nFrPdpInstalled: true,
    });
    expect(findAllByLocalName(adapted, 'IncludedNote')).toHaveLength(4);
  });

  test('returns a copy and leaves the input tree untouched', () => {
    const tree = facturx();
    adaptExpectedEtreeToInstalledModules(tree, { l10nFrPdpInstalled: false });
    expect(findAllByLocalName(tree, 'IncludedNote')).toHaveLength(4);
  });
});
