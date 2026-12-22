import { describe, expect, test } from 'bun:test';

import { getTaxUnitPartyIdentificationNode } from '../index';

describe('UBL tax unit identification (account_edi_xml_ubl_21_fr.py:198-208)', () => {
  test('the group SIREN is appended under scheme 0231', () => {
    expect(
      getTaxUnitPartyIdentificationNode({ hasTaxUnit: true, taxUnitSiren: '567740408' }),
    ).toEqual({ 'cbc:ID': { _text: '567740408', schemeID: '0231' } });
    expect(
      getTaxUnitPartyIdentificationNode({ hasTaxUnit: false, taxUnitSiren: '567740408' }),
    ).toBeNull();
  });
});
