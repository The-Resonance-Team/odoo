import { describe, expect, test } from 'bun:test';

import {
  PINT_ANZ_CUSTOMIZATION_ID,
  PINT_ANZ_PROFILE_ID,
  pintAnzCustomizationIdNode,
  pintAnzProfileIdNode,
} from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py.

describe('PINT A-NZ header nodes', () => {
  test('the profile id is always the Peppol billing one (:58-63)', () => {
    expect(pintAnzProfileIdNode({})).toEqual({
      'cbc:ProfileID': { _text: PINT_ANZ_PROFILE_ID },
    });
    // PINT writes selfbilling for self invoices; the A-NZ override wins.
    expect(
      pintAnzProfileIdNode({ 'cbc:ProfileID': { _text: 'urn:peppol:bis:selfbilling' } }),
    ).toEqual({ 'cbc:ProfileID': { _text: 'urn:peppol:bis:billing' } });
  });

  test('the customization id replaces the BIS3 one (:91-94)', () => {
    expect(
      pintAnzCustomizationIdNode({
        'cbc:CustomizationID': {
          _text: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
        },
        'cbc:ID': { _text: 'INV/1' },
      }),
    ).toEqual({
      'cbc:CustomizationID': { _text: PINT_ANZ_CUSTOMIZATION_ID },
      'cbc:ID': { _text: 'INV/1' },
    });
  });

  test('the document node is not mutated', () => {
    const node = {};
    pintAnzProfileIdNode(node);
    pintAnzCustomizationIdNode(node);
    expect(node).toEqual({});
  });
});
