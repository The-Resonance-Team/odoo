import { describe, expect, test } from 'bun:test';

import {
  addJpCustomizationIdNode,
  addJpInvoicePeriodNodes,
  addJpProfileIdNode,
  clearJpPartyLegalEntityCompanyIds,
} from '../index';

// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py:51-84
// and tests/expected_xmls/invoice.xml.

describe('JP PINT document nodes', () => {
  test('customization id and profile id are forced', () => {
    expect(addJpCustomizationIdNode({})).toEqual({
      'cbc:CustomizationID': { _text: 'urn:peppol:pint:billing-1@jp-1' },
    });
    // PINT would set the selfbilling profile for a self invoice; JP forces billing.
    expect(
      addJpProfileIdNode({ 'cbc:ProfileID': { _text: 'urn:peppol:bis:selfbilling' } }),
    ).toEqual({
      'cbc:ProfileID': { _text: 'urn:peppol:bis:billing' },
    });
  });

  test('an empty invoice period takes the invoice date', () => {
    expect(
      addJpInvoicePeriodNodes(
        { 'cac:InvoicePeriod': {} },
        { hasInvoice: true, invoiceDate: '2019-01-01' },
      ),
    ).toEqual({
      'cac:InvoicePeriod': {
        'cbc:StartDate': { _text: '2019-01-01' },
        'cbc:EndDate': { _text: '2019-01-01' },
      },
    });
  });

  test('a filled period, or no invoice, is left unchanged', () => {
    const filled = { 'cac:InvoicePeriod': { 'cbc:StartDate': { _text: '2020-02-02' } } };
    expect(addJpInvoicePeriodNodes(filled, { hasInvoice: true, invoiceDate: '2019-01-01' })).toBe(
      filled,
    );
    const empty = { 'cac:InvoicePeriod': {} };
    expect(addJpInvoicePeriodNodes(empty, { hasInvoice: false, invoiceDate: '2019-01-01' })).toBe(
      empty,
    );
  });

  test('a Japanese legal entity loses its CompanyID', () => {
    const nodes = [
      {
        'cbc:RegistrationName': { _text: 'partner_a' },
        'cbc:CompanyID': { _text: 'X', schemeID: '0221' },
      },
    ];
    expect(clearJpPartyLegalEntityCompanyIds(nodes, 'JP')).toEqual([
      { 'cbc:RegistrationName': { _text: 'partner_a' }, 'cbc:CompanyID': null },
    ]);
    // The expected invoice keeps no CompanyID under PartyLegalEntity for a JP partner.
    expect(clearJpPartyLegalEntityCompanyIds(nodes, 'FR')).toEqual(nodes);
    expect(clearJpPartyLegalEntityCompanyIds([], 'JP')).toEqual([]);
  });
});
