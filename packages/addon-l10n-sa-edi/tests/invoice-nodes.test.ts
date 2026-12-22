import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PIH,
  ZATCA_NAMESPACES,
  ZATCA_PROFILE_ID,
  ZATCA_SIGNATURE,
  additionalDocumentReferences,
  deliveryNodes,
  documentAllowanceCharge,
  isDocumentAllowanceCharge,
  priceAmount,
  prepaymentLineTaxTotal,
  previousInvoiceHash,
  riyadhIssue,
  sellersItemIdentification,
  signatureRequired,
  zatcaTaxGroupingFunction,
  zatcaTotalGroupingFunction,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py and
// account_edi_xml_ubl_21_zatca.py. The PIH placeholder is the literal at
// account_edi_xml_ubl_21_zatca.py:74-80.

describe('header values (account_edi_xml_ubl_21_zatca.py:51-114)', () => {
  test('profile id and signature constants', () => {
    expect(ZATCA_PROFILE_ID).toBe('reporting:1.0');
    expect(ZATCA_SIGNATURE).toEqual({
      id: 'urn:oasis:names:specification:ubl:signature:Invoice',
      signatureMethod: 'urn:oasis:names:specification:ubl:dsig:enveloped:xades',
    });
  });

  test('the PIH is the placeholder in sandbox or without a latest hash', () => {
    expect(previousInvoiceHash({ apiMode: 'sandbox', latestSubmissionHash: 'latest' })).toBe(
      DEFAULT_PIH,
    );
    expect(previousInvoiceHash({ apiMode: 'prod', latestSubmissionHash: '' })).toBe(DEFAULT_PIH);
    expect(previousInvoiceHash({ apiMode: 'prod', latestSubmissionHash: 'latest' })).toBe('latest');
    expect(previousInvoiceHash({ apiMode: 'preprod', latestSubmissionHash: null })).toBe(
      DEFAULT_PIH,
    );
  });

  test('additional document references: simplified has QR, both have PIH and ICV', () => {
    expect(
      additionalDocumentReferences({ invoiceType: 'simplified', chainIndex: 3, pih: 'H' }),
    ).toEqual([
      { id: 'QR', attachment: { text: 'N/A', mimeCode: 'text/plain' } },
      { id: 'PIH', attachment: { text: 'H', mimeCode: 'text/plain' } },
      { id: 'ICV', uuid: 3 },
    ]);
    expect(
      additionalDocumentReferences({ invoiceType: 'tax', chainIndex: 'ICV-1', pih: 'H' }),
    ).toEqual([
      { id: 'PIH', attachment: { text: 'H', mimeCode: 'text/plain' } },
      { id: 'ICV', uuid: 'ICV-1' },
    ]);
  });

  test('only simplified invoices are signed', () => {
    expect(signatureRequired('simplified')).toBe(true);
    expect(signatureRequired('tax')).toBe(false);
  });

  test('issue date and time are Riyadh local values', () => {
    expect(riyadhIssue(new Date('2022-09-05T05:20:02Z'))).toEqual({
      issueDate: '2022-09-05',
      issueTime: '08:20:02',
    });
  });

  test('the namespace map is the ZATCA UBL 2.1 declaration', () => {
    expect(ZATCA_NAMESPACES.cac).toContain('CommonAggregateComponents-2');
    expect(ZATCA_NAMESPACES.sbc).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2',
    );
    expect(ZATCA_NAMESPACES.xades).toBe('http://uri.etsi.org/01903/v1.3.2#');
  });
});

describe('delivery nodes (zatca_ubl_mixin.py:290-309)', () => {
  test('no delivery node, nothing to set', () => {
    expect(deliveryNodes({ hasDeliveryNode: false, issueDate: '2022-09-05 08:20:02' })).toBeNull();
  });

  test('the issue date fills a missing actual date and the location is cleared', () => {
    expect(
      deliveryNodes({
        hasDeliveryNode: true,
        actualDeliveryDate: null,
        issueDate: '2022-09-05 08:20:02',
        supplyEndDate: '2022-09-30',
      }),
    ).toEqual({
      actualDeliveryDate: '2022-09-05 08:20:02',
      latestDeliveryDate: '2022-09-30',
      deliveryLocation: null,
    });
  });

  test('an existing actual date is kept and no supply end date means no latest date', () => {
    expect(
      deliveryNodes({
        hasDeliveryNode: true,
        actualDeliveryDate: '2022-09-01 00:00:00',
        issueDate: '2022-09-05 08:20:02',
      }),
    ).toEqual({ actualDeliveryDate: '2022-09-01 00:00:00', deliveryLocation: null });
  });
});

describe('allowance charge (account_edi_xml_ubl_21_zatca.py:44-49, zatca_ubl_mixin.py:256-288)', () => {
  test('early payment or a negative base amount qualifies', () => {
    expect(
      isDocumentAllowanceCharge({ specialType: 'early_payment', totalExcludedCurrency: 10 }),
    ).toBe(true);
    expect(isDocumentAllowanceCharge({ totalExcludedCurrency: -1 })).toBe(true);
    expect(isDocumentAllowanceCharge({ totalExcludedCurrency: 1 })).toBe(false);
  });

  test('a negative amount becomes a document-level discount', () => {
    const key = {
      taxCategoryCode: 'S',
      taxExemptionReasonCode: null,
      taxExemptionReason: null,
      amount: 15,
      amountType: 'percent',
    };
    expect(
      documentAllowanceCharge({
        totalExcludedCurrency: -10.5,
        currencyName: 'SAR',
        taxCategories: [key],
      }),
    ).toEqual({
      kind: 'global-discount',
      chargeIndicator: 'false',
      reasonCode: '95',
      reason: 'Discount',
      amount: '10.50',
      currencyId: 'SAR',
      taxCategories: [key],
    });
  });

  test('an early payment is delegated to the base UBL builder', () => {
    expect(
      documentAllowanceCharge({
        specialType: 'early_payment',
        totalExcludedCurrency: 10,
        currencyName: 'SAR',
        taxCategories: [],
      }),
    ).toEqual({ kind: 'base-ubl-early-payment' });
  });

  test('a positive ordinary line has no node', () => {
    expect(
      documentAllowanceCharge({
        totalExcludedCurrency: 10,
        currencyName: 'SAR',
        taxCategories: [],
      }),
    ).toBeNull();
  });
});

describe('line helpers', () => {
  test('seller item identification prefers the product code', () => {
    expect(sellersItemIdentification({ code: 'C1', defaultCode: 'D1' })).toBe('C1');
    expect(sellersItemIdentification({ code: null, defaultCode: 'D1' })).toBe('D1');
    expect(sellersItemIdentification({})).toBeNull();
  });

  test('price amount keeps 10 decimals (BR-KSA-EN16931-11)', () => {
    expect(priceAmount(200 / 1.15)).toBe(173.9130434783);
    expect(priceAmount(1 / 3)).toBe(0.3333333333);
    expect(priceAmount(10)).toBe(10);
  });

  test('the total grouping function drops withholding taxes', () => {
    expect(zatcaTotalGroupingFunction({ tax: { amount: -10 } })).toBeNull();
    expect(zatcaTotalGroupingFunction({ tax: { amount: 15 } })).toBe(true);
    expect(zatcaTotalGroupingFunction(null)).toBe(true);
  });

  test('the tax grouping function builds the ZATCA category key', () => {
    expect(
      zatcaTaxGroupingFunction(
        { countryCode: 'SA' },
        { countryCode: 'SA' },
        { tax: { amount: -10 } },
      ),
    ).toBeNull();
    expect(
      zatcaTaxGroupingFunction(
        { countryCode: 'SA' },
        { countryCode: 'SA' },
        { tax: { amount: 15 } },
      ),
    ).toEqual({
      taxCategoryCode: 'S',
      taxExemptionReasonCode: null,
      taxExemptionReason: null,
      amount: 15,
      amountType: 'percent',
    });
    expect(
      zatcaTaxGroupingFunction(
        { countryCode: 'SA' },
        { countryCode: 'SA' },
        {
          tax: { amount: 0, ublCiiTaxExemptionReasonCode: 'VATEX-SA-32' },
        },
      ),
    ).toEqual({
      taxCategoryCode: 'Z',
      taxExemptionReasonCode: 'VATEX-SA-32',
      taxExemptionReason: 'Export of goods.',
      amount: 0,
      amountType: 'percent',
    });
  });
});

describe('prepayment line tax total (account_edi_xml_ubl_21_zatca.py:255-284)', () => {
  test('zero totals and one subtotal per truthy key', () => {
    const node = prepaymentLineTaxTotal({
      aggregatedTaxDetails: [
        {
          groupingKey: {
            taxCategoryCode: 'S',
            taxExemptionReasonCode: null,
            taxExemptionReason: null,
            amount: 15,
            amountType: 'percent',
          },
          baseAmountCurrency: 100,
          taxAmountCurrency: 15,
        },
        { groupingKey: null, baseAmountCurrency: 50, taxAmountCurrency: 5 },
      ],
      currencyName: 'SAR',
      currencyDp: 2,
    });
    expect(node.taxAmount).toBe('0.00');
    expect(node.roundingAmount).toBe('0.00');
    expect(node.currencyId).toBe('SAR');
    expect(node.taxSubtotals).toEqual([
      {
        taxableAmount: '100.00',
        taxAmount: '15.00',
        percent: 15,
        taxCategory: {
          code: 'S',
          percent: 15,
          exemptionReasonCode: null,
          exemptionReason: null,
        },
      },
    ]);
  });
});
