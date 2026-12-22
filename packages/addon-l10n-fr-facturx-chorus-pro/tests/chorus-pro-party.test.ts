import { describe, expect, test } from 'bun:test';

import { CHORUS_PRO_SIRET, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import {
  addChorusProPartyIdentificationNodes,
  addChorusProPartyLegalEntityNodes,
  type ChorusProPartnerRef,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:44-94
// and odoo-old/addons/l10n_fr_facturx_chorus_pro/tests/test_ubl_export_bis3_fr.py.

const chorusCustomer = { routingScheme: '0009', routingEndpoint: CHORUS_PRO_SIRET };
const nonChorusCustomer = { routingScheme: '0009', routingEndpoint: '40678483500521' };

// Values of partner_fr_chorus_pro (tests/common.py): Chorus Pro - Commune de Nantes.
const nantesPartner: ChorusProPartnerRef = {
  name: 'Chorus Pro - Commune de Nantes',
  countryCode: 'FR',
  vat: 'FR74214401093',
  additionalIdentifiers: { FR_SIRET: '21440109300015' },
};

// Values of the DROM customer of test_export_invoice_chorus_pro_overseas_drom.
const martiniquePartner: ChorusProPartnerRef = {
  name: 'Chorus Pro - Ville du Lamentin (Martinique)',
  countryCode: 'MQ',
  vat: 'FR19219722139',
  additionalIdentifiers: { FR_SIRET: '21972213900017' },
};

// What the base builders wrote before this addon's extension.
function basePartyNode(): XmlNode {
  return {
    'cbc:EndpointID': { _text: CHORUS_PRO_SIRET, schemeID: '0009' },
    'cac:PartyIdentification': [{ 'cbc:ID': { _text: 'BASE-ID', schemeID: null } }],
    'cac:PartyLegalEntity': [
      {
        'cbc:RegistrationName': { _text: 'Base Partner' },
        'cbc:CompanyID': { _text: 'BASE-COMPANY-ID', schemeID: null },
      },
    ],
  };
}

describe('addChorusProPartyIdentificationNodes (account_edi_xml_ubl_bis3.py:44-72)', () => {
  test('a French customer is identified by its SIRET under scheme 0009', () => {
    const result = addChorusProPartyIdentificationNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: nantesPartner,
    });
    expect(result['cac:PartyIdentification']).toEqual([
      { 'cbc:ID': { _text: '21440109300015', schemeID: '0009' } },
    ]);
    expect(result['cbc:EndpointID']).toEqual({ _text: CHORUS_PRO_SIRET, schemeID: '0009' });
  });

  test('a DROM customer is identified by its SIRET too (Odoo test_export_invoice_chorus_pro_overseas_drom)', () => {
    const result = addChorusProPartyIdentificationNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: martiniquePartner,
    });
    const identification = result['cac:PartyIdentification'] as XmlNode[];
    expect(identification[0]['cbc:ID']).toEqual({
      _text: '21972213900017',
      schemeID: '0009',
    });
  });

  test('a French partner without SIRET falls back to its VAT with no scheme', () => {
    const result = addChorusProPartyIdentificationNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: { countryCode: 'FR', vat: 'FR74214401093', additionalIdentifiers: {} },
    });
    expect(result['cac:PartyIdentification']).toEqual([
      { 'cbc:ID': { _text: 'FR74214401093', schemeID: null } },
    ]);
  });

  test('a non-French partner is identified by its VAT with no scheme', () => {
    const result = addChorusProPartyIdentificationNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: {
        countryCode: 'BE',
        vat: 'BE0477472701',
        additionalIdentifiers: { FR_SIRET: '21440109300015' },
      },
    });
    expect(result['cac:PartyIdentification']).toEqual([
      { 'cbc:ID': { _text: 'BE0477472701', schemeID: null } },
    ]);
  });

  test('without SIRET or VAT the base nodes are replaced by an empty list', () => {
    const result = addChorusProPartyIdentificationNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: { countryCode: 'FR' },
    });
    expect(result['cac:PartyIdentification']).toEqual([]);
  });

  test('a customer not behind Chorus Pro leaves the party node unchanged', () => {
    const base = basePartyNode();
    expect(
      addChorusProPartyIdentificationNodes(base, {
        customer: nonChorusCustomer,
        partner: nantesPartner,
      }),
    ).toEqual(base);
  });

  test('the input node is not mutated', () => {
    const base = basePartyNode();
    addChorusProPartyIdentificationNodes(base, {
      customer: chorusCustomer,
      partner: nantesPartner,
    });
    expect(base).toEqual(basePartyNode());
  });
});

describe('addChorusProPartyLegalEntityNodes (account_edi_xml_ubl_bis3.py:74-94)', () => {
  test('a French customer with a SIRET gets a registration name and the SIRET under scheme 0009', () => {
    const result = addChorusProPartyLegalEntityNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: nantesPartner,
    });
    expect(result['cac:PartyLegalEntity']).toEqual([
      {
        'cbc:RegistrationName': { _text: 'Chorus Pro - Commune de Nantes' },
        'cbc:CompanyID': { _text: '21440109300015', schemeID: '0009' },
      },
    ]);
  });

  test('a DROM customer with a SIRET is handled like metropolitan France', () => {
    const result = addChorusProPartyLegalEntityNodes(basePartyNode(), {
      customer: chorusCustomer,
      partner: martiniquePartner,
    });
    const legalEntity = result['cac:PartyLegalEntity'] as XmlNode[];
    expect(legalEntity[0]['cbc:CompanyID']).toEqual({
      _text: '21972213900017',
      schemeID: '0009',
    });
  });

  test('a French partner without SIRET keeps the base legal entity', () => {
    const base = basePartyNode();
    expect(
      addChorusProPartyLegalEntityNodes(base, {
        customer: chorusCustomer,
        partner: { countryCode: 'FR', vat: 'FR74214401093' },
      }),
    ).toEqual(base);
  });

  test('a non-French partner keeps the base legal entity even with a SIRET', () => {
    const base = basePartyNode();
    expect(
      addChorusProPartyLegalEntityNodes(base, {
        customer: chorusCustomer,
        partner: {
          countryCode: 'BE',
          additionalIdentifiers: { FR_SIRET: '21440109300015' },
        },
      }),
    ).toEqual(base);
  });

  test('a customer not behind Chorus Pro leaves the party node unchanged', () => {
    const base = basePartyNode();
    expect(
      addChorusProPartyLegalEntityNodes(base, {
        customer: nonChorusCustomer,
        partner: nantesPartner,
      }),
    ).toEqual(base);
  });

  test('the input node is not mutated', () => {
    const base = basePartyNode();
    addChorusProPartyLegalEntityNodes(base, {
      customer: chorusCustomer,
      partner: nantesPartner,
    });
    expect(base).toEqual(basePartyNode());
  });
});
