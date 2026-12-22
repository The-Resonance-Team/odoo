import { describe, expect, test } from 'bun:test';

import type { NodeValue, XmlNode } from '@odoo/addon-account-edi-ubl-cii';
import { getAeDocumentNodeConstraints } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// :265-378 (_export_document_node_constraints override). The messages are
// Odoo's English source strings.

type Node = XmlNode;

function party(name: string, companyId: NodeValue): Node {
  return {
    'cac:PartyName': { 'cbc:Name': { _text: name } },
    'cac:PartyLegalEntity': [{ 'cbc:CompanyID': companyId }],
  };
}

function documentNode(overrides: Node = {}): Node {
  return {
    'cbc:ProfileExecutionID': { _text: '00000000' },
    'cac:AccountingSupplierParty': {
      'cac:Party': party('company_1_data', {
        _text: '112345678900001',
        schemeAgencyID: 'TL',
        schemeAgencyName: 'Trade License issuing Authority',
      }),
    },
    'cac:AccountingCustomerParty': {
      'cac:Party': party('AE Partner', {
        _text: '112345678900003',
        schemeAgencyID: 'TL',
        schemeAgencyName: 'Trade License issuing Authority',
      }),
    },
    'cac:InvoiceLine': [
      {
        'cac:Item': {
          'cac:CommodityClassification': [
            { 'cbc:CommodityCode': { _text: 'G' } },
            { 'cbc:ItemClassificationCode': { _text: '7214' } },
          ],
        },
      },
    ],
    ...overrides,
  };
}

function keys(node: Node, isInvoice = true): string[] {
  return Object.keys(getAeDocumentNodeConstraints({ documentNode: node, isInvoice }));
}

describe('transaction type constraints (account_edi_xml_pint_ae.py:291-306)', () => {
  test('a Free Trade Zone supply needs a Beneficiary ID (ibr-007-ae)', () => {
    expect(keys(documentNode({ 'cbc:ProfileExecutionID': { _text: '10000000' } }))).toEqual([
      'ibr_007_ae_beneficiary_id_required',
    ]);
    expect(
      keys(
        documentNode({
          'cbc:ProfileExecutionID': { _text: '10000000' },
          'cac:BuyerCustomerParty': { 'cac:Party': {} },
        }),
      ),
    ).toEqual([]);
  });

  test('a Disclosed Agent Billing needs a Principal ID (ibr-137-ae)', () => {
    expect(keys(documentNode({ 'cbc:ProfileExecutionID': { _text: '00000100' } }))).toEqual([
      'ibr_137_ae_principal_id_required',
    ]);
  });

  test('an Others billing frequency needs a note (ibr-160-ae)', () => {
    expect(
      keys(
        documentNode({
          'cac:InvoicePeriod': { 'cbc:DescriptionCode': { _text: 'OTH' } },
        }),
      ),
    ).toEqual(['ibr_160_ae_billing_frequency_note_required']);
    expect(
      keys(
        documentNode({
          'cac:InvoicePeriod': { 'cbc:DescriptionCode': { _text: 'OTH' } },
          'cbc:Note': { _text: 'Billed every 10 days' },
        }),
      ),
    ).toEqual([]);
  });
});

describe('credit note constraints (account_edi_xml_pint_ae.py:308-324)', () => {
  const creditNote = (overrides: Node = {}): Node =>
    documentNode({
      'cbc:CreditNoteTypeCode': { _text: 381 },
      'cac:DiscrepancyResponse': { 'cbc:ResponseCode': { _text: null } },
      'cac:BillingReference': [],
      'cac:CreditNoteLine': [
        {
          'cac:Item': {
            'cac:CommodityClassification': [
              { 'cbc:CommodityCode': { _text: 'G' } },
              { 'cbc:ItemClassificationCode': { _text: '7214' } },
            ],
          },
        },
      ],
      ...overrides,
    });

  test('a 381 credit note needs a reason (ibr-158-ae)', () => {
    expect(keys(creditNote(), false)).toEqual(['ibr_158_ae_credit_note_reason_required']);
  });

  test('a reasoned credit note needs a preceding invoice (ibr-055-ae)', () => {
    expect(
      keys(
        creditNote({
          'cac:DiscrepancyResponse': { 'cbc:ResponseCode': { _text: 'DL8.61.1.A' } },
        }),
        false,
      ),
    ).toEqual(['ibr_055_ae_preceding_invoice_required']);
  });

  test('a billing reference or a Volume Discount reason satisfies it', () => {
    expect(
      keys(
        creditNote({
          'cac:DiscrepancyResponse': { 'cbc:ResponseCode': { _text: 'DL8.61.1.A' } },
          'cac:BillingReference': [{ 'cac:InvoiceDocumentReference': {} }],
        }),
        false,
      ),
    ).toEqual([]);
    expect(
      keys(
        creditNote({
          'cac:DiscrepancyResponse': { 'cbc:ResponseCode': { _text: 'VD' } },
        }),
        false,
      ),
    ).toEqual([]);
  });
});

describe('legal registration constraints (account_edi_xml_pint_ae.py:326-353)', () => {
  test('a supplier Passport needs its issuing country (ibr-012-ae)', () => {
    const node = documentNode({
      'cac:AccountingSupplierParty': {
        'cac:Party': party('company_1_data', {
          _text: '112345678900001',
          schemeAgencyID: 'PAS',
          schemeAgencyName: null,
        }),
      },
    });
    expect(getAeDocumentNodeConstraints({ documentNode: node, isInvoice: true })).toEqual({
      ibr_012_ae_passport_country_required:
        'company_1_data: Passport Issuing Country is missing [IBR-012-AE].',
    });
  });

  test('a customer Trade license needs its authority name (ibr-101-ae)', () => {
    const node = documentNode({
      'cac:AccountingCustomerParty': {
        'cac:Party': party('AE Partner', {
          _text: '112345678900003',
          schemeAgencyID: 'TL',
        }),
      },
    });
    expect(getAeDocumentNodeConstraints({ documentNode: node, isInvoice: true })).toEqual({
      ibr_101_ae_authority_name_required: 'AE Partner: Authority Name is missing [IBR-101-AE].',
    });
  });
});

describe('line constraints (account_edi_xml_pint_ae.py:355-375)', () => {
  test('goods need an HS code (ibr-184-ae)', () => {
    expect(
      keys(
        documentNode({
          'cac:InvoiceLine': [
            {
              'cac:Item': {
                'cac:CommodityClassification': [{ 'cbc:CommodityCode': { _text: 'G' } }],
              },
            },
          ],
        }),
      ),
    ).toEqual(['ibr_184_ae_line_hs_code_required_1']);
  });

  test('services need a service accounting code (ibr-185-ae)', () => {
    expect(
      keys(
        documentNode({
          'cac:InvoiceLine': [
            {
              'cac:Item': {
                'cac:CommodityClassification': [{ 'cbc:CommodityCode': { _text: 'S' } }],
              },
            },
          ],
        }),
      ),
    ).toEqual(['ibr_185_ae_line_service_accounting_code_required_1']);
  });

  test('both need one of each, indexed from one', () => {
    expect(
      keys(
        documentNode({
          'cac:InvoiceLine': [
            {
              'cac:Item': {
                'cac:CommodityClassification': [{ 'cbc:CommodityCode': { _text: 'B' } }],
              },
            },
            {
              'cac:Item': {
                'cac:CommodityClassification': [{ 'cbc:CommodityCode': { _text: 'B' } }],
              },
            },
          ],
        }),
      ),
    ).toEqual([
      'ibr_184_ae_line_hs_code_required_1',
      'ibr_185_ae_line_service_accounting_code_required_1',
      'ibr_184_ae_line_hs_code_required_2',
      'ibr_185_ae_line_service_accounting_code_required_2',
    ]);
  });

  test('a complete item has no constraint', () => {
    expect(
      keys(
        documentNode({
          'cac:InvoiceLine': [
            {
              'cac:Item': {
                'cac:CommodityClassification': [
                  { 'cbc:CommodityCode': { _text: 'B' } },
                  { 'cbc:ItemClassificationCode': { _text: '8517' } },
                ],
                'cac:AdditionalItemIdentification': { 'cbc:ID': { _text: '998311' } },
              },
            },
          ],
        }),
      ),
    ).toEqual([]);
  });
});

describe('parent constraints', () => {
  test('the parent constraints are kept and extended', () => {
    expect(
      getAeDocumentNodeConstraints({
        baseConstraints: { parent_error: 'Parent message' },
        documentNode: documentNode({ 'cbc:ProfileExecutionID': { _text: '10000000' } }),
        isInvoice: true,
      }),
    ).toEqual({
      parent_error: 'Parent message',
      ibr_007_ae_beneficiary_id_required:
        'Beneficiary ID is missing for a Free Trade Zone supply [IBR-007-AE].',
    });
  });
});
