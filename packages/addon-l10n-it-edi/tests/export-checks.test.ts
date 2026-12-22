import { describe, expect, test } from 'bun:test';
import { baseExportCheck, checkLinesForTaxKind, exportTaxesCheck } from '@odoo/addon-l10n-it-edi';
import type { ItBaseExportMove } from '@odoo/addon-l10n-it-edi';

const today = new Date(Date.UTC(2026, 11, 22));

const move: ItBaseExportMove = {
  amountTotal: 100,
  companyTaxSystem: 'RF01',
  isSelfInvoice: false,
  hasPdfWithoutEdiAttachment: false,
  servicesOrGoods: 'consu',
  partnerIsPublicAdministration: false,
  partnerPaIndex: '1234567',
  originDocumentType: false,
  originDocumentDate: null,
  cig: false,
  cup: false,
  isSimplifiedDocumentType: false,
};

describe('FatturaPA export checks', () => {
  test('a VAT tax must be on every product line', () => {
    // account_move.py:2226-2246.
    expect(
      checkLinesForTaxKind([{ displayType: 'product', taxCounts: { vat: 1 } }], 'vat', 'VAT'),
    ).toEqual({});
    expect(
      checkLinesForTaxKind([{ displayType: 'product', taxCounts: { vat: 0 } }], 'vat', 'VAT'),
    ).toEqual({
      l10n_it_edi_move_vat_tax_per_line: {
        message: 'Invoices must have exactly one VAT tax set per line.',
      },
    });
    expect(
      checkLinesForTaxKind([{ displayType: 'product', taxCounts: { vat: 2 } }], 'vat', 'VAT'),
    ).toHaveProperty('l10n_it_edi_move_vat_tax_per_line');
    // Non-product lines are ignored.
    expect(
      checkLinesForTaxKind([{ displayType: 'line_note', taxCounts: {} }], 'vat', 'VAT'),
    ).toEqual({});
    expect(
      checkLinesForTaxKind(
        [{ displayType: 'product', taxCounts: { withholding: 2 } }],
        'withholding',
        'Withholding',
        0,
        1,
      ),
    ).toEqual({
      l10n_it_edi_move_withholding_tax_per_line: {
        message: 'Invoices must have at most one Withholding tax set per line.',
      },
    });
  });

  test('the export taxes check covers VAT, withholding and pension fund', () => {
    // account_move.py:2216-2224.
    expect(
      exportTaxesCheck([
        {
          displayType: 'product',
          taxCounts: { vat: 1, withholding_no_enasarco: 1, pension_fund: 2 },
        },
      ]),
    ).toEqual({});
    expect(Object.keys(exportTaxesCheck([{ displayType: 'product', taxCounts: {} }]))).toEqual([
      'l10n_it_edi_move_vat_tax_per_line',
    ]);
    expect(
      Object.keys(
        exportTaxesCheck([{ displayType: 'product', taxCounts: { vat: 1, pension_fund: 3 } }]),
      ),
    ).toEqual(['l10n_it_edi_move_pension_fund_tax_per_line']);
  });

  test('the base check reports the PDF, reverse-charge mix, PA and CIG/CUP errors', () => {
    // account_move.py:2185-2214.
    expect(baseExportCheck([move], today)).toEqual({});

    expect(baseExportCheck([{ ...move, hasPdfWithoutEdiAttachment: true }], today)).toHaveProperty(
      'l10n_it_edi_pdf_already_generated',
    );
    expect(
      baseExportCheck([{ ...move, isSelfInvoice: true, servicesOrGoods: 'both' }], today),
    ).toHaveProperty('l10n_it_edi_move_rc_mixed_product_types');
    expect(
      baseExportCheck([{ ...move, isSelfInvoice: true, servicesOrGoods: 'service' }], today),
    ).toEqual({});

    expect(
      baseExportCheck([{ ...move, partnerIsPublicAdministration: true }], today),
    ).toHaveProperty('move_missing_origin_document');
    expect(
      baseExportCheck(
        [
          {
            ...move,
            partnerIsPublicAdministration: true,
            originDocumentType: 'purchase_order',
            originDocumentDate: new Date(Date.UTC(2026, 11, 23)),
          },
        ],
        today,
      ),
    ).toHaveProperty('l10n_it_edi_move_future_origin_document_date');

    expect(baseExportCheck([{ ...move, cig: '0987654321' }], today)).toHaveProperty(
      'move_missing_origin_document_field',
    );
    expect(
      baseExportCheck(
        [{ ...move, cig: '0987654321', originDocumentType: 'purchase_order' }],
        today,
      ),
    ).toEqual({});
    // A 6-character PA index is not a 7-character destination code.
    expect(baseExportCheck([{ ...move, partnerPaIndex: '123456', cig: '1' }], today)).toEqual({});
  });

  test('the base check also runs the simplified checks', () => {
    // account_move.py:2209-2212.
    expect(
      baseExportCheck(
        [
          {
            ...move,
            isSimplifiedDocumentType: true,
            amountTotal: 500,
          },
        ],
        today,
      ),
    ).toHaveProperty('l10n_it_edi_move_simplified_amount');
    expect(
      baseExportCheck(
        [
          {
            ...move,
            isSimplifiedDocumentType: true,
            amountTotal: 100,
            partnerSimplifiedCheckKeys: ['l10n_it_edi_partner_simplified'],
          },
        ],
        today,
      ),
    ).toHaveProperty('l10n_it_edi_partner_simplified');
    // A non-simplified move skips these checks.
    expect(baseExportCheck([{ ...move, amountTotal: 500 }], today)).toEqual({});
  });
});
