import { describe, expect, test } from 'bun:test';

import { CHORUS_PRO_SIRET, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { addChorusProInvoiceHeaderNodes, type ChorusProHeaderInput } from '../index';

// Odoo 20 source:
// odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:25-42.

const chorusCustomer = { routingScheme: '0009', routingEndpoint: CHORUS_PRO_SIRET };
const nonChorusCustomer = { routingScheme: '0009', routingEndpoint: '40678483500521' };

// The base builder already wrote these nodes (account_edi_xml_ubl_20.py:263-281).
function baseDocumentNode(): XmlNode {
  return {
    'cbc:ID': { _text: 'INV/2026/00001' },
    'cac:OrderReference': {
      'cbc:ID': { _text: 'PO-BASE' },
      'cbc:SalesOrderID': { _text: 'SO001' },
    },
  };
}

function input(overrides: Partial<ChorusProHeaderInput> = {}): ChorusProHeaderInput {
  return {
    customer: chorusCustomer,
    buyerReference: 'SERVICE-42',
    purchaseOrderReference: 'ENGAGEMENT-7',
    ...overrides,
  };
}

describe('addChorusProInvoiceHeaderNodes (account_edi_xml_ubl_bis3.py:25-42)', () => {
  test('the service code becomes BuyerReference and the commitment number replaces OrderReference', () => {
    const result = addChorusProInvoiceHeaderNodes(baseDocumentNode(), input());
    expect(result['cbc:BuyerReference']).toEqual({ _text: 'SERVICE-42' });
    expect(result['cac:OrderReference']).toEqual({ 'cbc:ID': { _text: 'ENGAGEMENT-7' } });
    expect(result['cbc:ID']).toEqual({ _text: 'INV/2026/00001' });
  });

  test('the base OrderReference stays when there is no purchase order reference', () => {
    const result = addChorusProInvoiceHeaderNodes(
      baseDocumentNode(),
      input({ purchaseOrderReference: null }),
    );
    expect(result['cac:OrderReference']).toEqual({
      'cbc:ID': { _text: 'PO-BASE' },
      'cbc:SalesOrderID': { _text: 'SO001' },
    });
    expect(result['cbc:BuyerReference']).toEqual({ _text: 'SERVICE-42' });
  });

  test('no BuyerReference when the buyer reference is falsy', () => {
    const result = addChorusProInvoiceHeaderNodes(
      baseDocumentNode(),
      input({ buyerReference: '' }),
    );
    expect(result['cbc:BuyerReference']).toBeUndefined();
  });

  test('a customer not behind Chorus Pro leaves the document node unchanged', () => {
    const base = baseDocumentNode();
    expect(addChorusProInvoiceHeaderNodes(base, input({ customer: nonChorusCustomer }))).toEqual(
      base,
    );
  });

  test('the input node is not mutated', () => {
    const base = baseDocumentNode();
    addChorusProInvoiceHeaderNodes(base, input());
    expect(base).toEqual(baseDocumentNode());
  });
});
