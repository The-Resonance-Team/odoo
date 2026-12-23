import { describe, expect, test } from 'bun:test';

import {
  ETA_RECEIPT_ERRORS,
  checkEtaReceiptData,
  type EtaValidationInput,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:401-432 and
// tests/test_check_data.py (Odoo 20 @ 67611077d3ee).

function input(overrides: Partial<EtaValidationInput> = {}): EtaValidationInput {
  return {
    hasBranch: true,
    branchIdentifier: '0',
    hasActivityType: true,
    isRefund: false,
    originalState: null,
    originalPartnerId: null,
    partnerId: 1,
    hasNegativeLine: false,
    amountTotal: 10,
    invoicingThreshold: 150000,
    hasPartner: true,
    buyerType: 'P',
    partnerNin: '12345678901234',
    branchVat: '111222333',
    partnerVat: '999888777',
    branchMissingAddress: false,
    lines: [
      {
        productName: 'Widget',
        uomCode: 'C62',
        taxes: [{ name: 'EG VAT 14%', etaCode: 't1_v009' }],
      },
    ],
    ...overrides,
  };
}

describe('_l10n_eg_edi_pos_check_data (pos_order.py:401-432)', () => {
  test('a fully configured receipt returns no errors', () => {
    // test_all_valid_returns_empty
    expect(checkEtaReceiptData(input())).toEqual([]);
  });

  test('the journal needs a branch, a branch identifier and an activity type', () => {
    expect(checkEtaReceiptData(input({ hasBranch: false }))).toContain(ETA_RECEIPT_ERRORS.journal);
    expect(checkEtaReceiptData(input({ branchIdentifier: '' }))).toContain(
      ETA_RECEIPT_ERRORS.journal,
    );
    expect(checkEtaReceiptData(input({ hasActivityType: false }))).toContain(
      ETA_RECEIPT_ERRORS.journal,
    );
  });

  test('a refund of an unsent original is rejected', () => {
    // test_refund_original_not_sent_returns_error
    const errors = checkEtaReceiptData(
      input({ isRefund: true, originalState: 'error_test', originalPartnerId: 1 }),
    );
    expect(errors).toContain(ETA_RECEIPT_ERRORS.originalNotSent);
  });

  test('a refund whose partner differs from the original is rejected', () => {
    // test_refund_partner_mismatch_returns_error
    const errors = checkEtaReceiptData(
      input({ isRefund: true, originalState: 'sent_test', originalPartnerId: 1, partnerId: 2 }),
    );
    expect(errors).toContain(ETA_RECEIPT_ERRORS.refundPartner);
  });

  test('a sent original with the same partner passes the refund checks', () => {
    expect(
      checkEtaReceiptData(
        input({
          isRefund: true,
          originalState: 'sent',
          originalPartnerId: 1,
          partnerId: 1,
          hasNegativeLine: true,
        }),
      ),
    ).toEqual([]);
  });

  test('a negative line is rejected only on a non-refund', () => {
    // test_non_refund_with_negative_line_returns_error
    expect(checkEtaReceiptData(input({ hasNegativeLine: true }))).toContain(
      ETA_RECEIPT_ERRORS.negativeLines,
    );
    expect(
      checkEtaReceiptData(
        input({
          isRefund: true,
          originalState: 'sent_test',
          originalPartnerId: 1,
          hasNegativeLine: true,
        }),
      ),
    ).toEqual([]);
  });

  test('above the threshold a domestic person needs a National ID', () => {
    // test_threshold_domestic_person_no_vat_returns_error
    expect(checkEtaReceiptData(input({ amountTotal: 150000, partnerNin: null }))).toContain(
      ETA_RECEIPT_ERRORS.threshold,
    );
    // test_threshold_domestic_person_with_vat_passes
    expect(checkEtaReceiptData(input({ amountTotal: 150000, partnerNin: '123' }))).not.toContain(
      ETA_RECEIPT_ERRORS.threshold,
    );
    // Odoo uses >=, so exactly the threshold triggers.
    expect(checkEtaReceiptData(input({ amountTotal: 149999.99, partnerNin: null }))).not.toContain(
      ETA_RECEIPT_ERRORS.threshold,
    );
  });

  test('above the threshold a missing partner is rejected, a foreign buyer is not', () => {
    expect(
      checkEtaReceiptData(input({ amountTotal: 1, invoicingThreshold: 1, hasPartner: false })),
    ).toContain(ETA_RECEIPT_ERRORS.threshold);
    expect(
      checkEtaReceiptData(
        input({ amountTotal: 1, invoicingThreshold: 1, buyerType: 'F', partnerNin: null }),
      ),
    ).not.toContain(ETA_RECEIPT_ERRORS.threshold);
  });

  test('a refund skips the threshold check', () => {
    expect(
      checkEtaReceiptData(
        input({
          isRefund: true,
          originalState: 'sent_test',
          originalPartnerId: 1,
          amountTotal: 1,
          invoicingThreshold: 1,
          partnerNin: null,
        }),
      ),
    ).not.toContain(ETA_RECEIPT_ERRORS.threshold);
  });

  test('the branch and the customer cannot share a VAT', () => {
    // test_branch_vat_equals_partner_vat_returns_error
    expect(checkEtaReceiptData(input({ partnerVat: '111222333' }))).toContain(
      ETA_RECEIPT_ERRORS.branchVat,
    );
  });

  test('a branch with missing address data is rejected', () => {
    // test_branch_address_missing_field_returns_error
    expect(checkEtaReceiptData(input({ branchMissingAddress: true }))).toContain(
      ETA_RECEIPT_ERRORS.branchAddress,
    );
  });

  test('a line UoM without an ETA code is rejected', () => {
    // test_uom_without_unit_code_returns_error
    expect(
      checkEtaReceiptData(input({ lines: [{ productName: 'Widget', uomCode: null, taxes: [] }] })),
    ).toEqual(['Product Widget has no ETA unit-of-measure code.']);
  });

  test('a line tax without an ETA code is rejected', () => {
    // test_tax_without_eta_code_returns_error
    expect(
      checkEtaReceiptData(
        input({
          lines: [
            {
              productName: 'Widget',
              uomCode: 'C62',
              taxes: [{ name: 'EG Uncoded Tax', etaCode: '' }],
            },
          ],
        }),
      ),
    ).toEqual(['Tax EG Uncoded Tax has no ETA tax code.']);
  });

  test('errors keep Odoo order: journal, negative line, threshold, VAT, address, lines', () => {
    const errors = checkEtaReceiptData(
      input({
        branchIdentifier: '',
        hasNegativeLine: true,
        amountTotal: 150000,
        partnerNin: null,
        partnerVat: '111222333',
        branchMissingAddress: true,
        lines: [{ productName: 'Widget', uomCode: null, taxes: [{ name: 'T', etaCode: null }] }],
      }),
    );
    expect(errors).toEqual([
      ETA_RECEIPT_ERRORS.journal,
      ETA_RECEIPT_ERRORS.negativeLines,
      ETA_RECEIPT_ERRORS.threshold,
      ETA_RECEIPT_ERRORS.branchVat,
      ETA_RECEIPT_ERRORS.branchAddress,
      'Product Widget has no ETA unit-of-measure code.',
      'Tax T has no ETA tax code.',
    ]);
  });

  test('refund errors come before the threshold error, which a refund skips', () => {
    const errors = checkEtaReceiptData(
      input({
        isRefund: true,
        originalState: 'error',
        originalPartnerId: 1,
        partnerId: 2,
        amountTotal: 150000,
        partnerNin: null,
      }),
    );
    expect(errors).toEqual([ETA_RECEIPT_ERRORS.originalNotSent, ETA_RECEIPT_ERRORS.refundPartner]);
  });
});
