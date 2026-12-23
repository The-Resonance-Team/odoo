import { describe, expect, test } from 'bun:test';

import { pintMyCustomizationIdNode, pintMyProfileIdNode } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:97-105.

describe('PINT MY header nodes', () => {
  test('the customization id replaces the BIS3 one and keeps the other keys', () => {
    const documentNode = {
      'cbc:CustomizationID': {
        _text: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      },
      'cbc:ProfileID': { _text: 'urn:peppol:bis:billing' },
    };
    const result = pintMyCustomizationIdNode(documentNode);
    expect(result['cbc:CustomizationID']).toEqual({ _text: 'urn:peppol:pint:billing-1@my-1' });
    expect(result['cbc:ProfileID']).toEqual({ _text: 'urn:peppol:bis:billing' });
    expect(documentNode['cbc:CustomizationID']).toEqual({
      _text: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
    });
  });

  test('the profile id is always the billing one, overriding self-billing', () => {
    const result = pintMyProfileIdNode({
      'cbc:ProfileID': { _text: 'urn:peppol:bis:selfbilling' },
    });
    expect(result['cbc:ProfileID']).toEqual({ _text: 'urn:peppol:bis:billing' });
  });
});
