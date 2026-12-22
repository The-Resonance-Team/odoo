import { describe, expect, test } from 'bun:test';

import {
  invoicePdfMoveResIds,
  postedPdfMovesToCheck,
  postedPdfUnlinkErrorMessage,
  restrictedPostedPdfMoves,
  type IrAttachmentLike,
  type SaMoveLike,
} from '@odoo/addon-l10n-sa';

// Ported from odoo-old/addons/l10n_sa/models/ir_attachment.py (Odoo 20 @
// 67611077d3ee).
const pdf = (
  resId: number | null,
  overrides: Partial<IrAttachmentLike> = {},
): IrAttachmentLike => ({
  resModel: 'account.move',
  resField: 'invoice_pdf_report_file',
  resId,
  ...overrides,
});
const move = (id: number, overrides: Partial<SaMoveLike> = {}): SaMoveLike => ({
  id,
  countryCode: 'SA',
  state: 'posted',
  invoicePdfName: `INV-${id}.pdf`,
  ...overrides,
});

describe('_get_posted_pdf_moves_to_check (ir_attachment.py:17-27)', () => {
  test('keeps only invoice PDF attachments of account.move, deduplicated', () => {
    expect(
      invoicePdfMoveResIds([
        pdf(1),
        pdf(1),
        pdf(2),
        pdf(3, { resModel: 'res.partner' }),
        pdf(4, { resField: 'invoice_pdf_report_id' }),
        pdf(null),
      ]),
    ).toEqual([1, 2]);
  });

  test('drops ids whose move no longer exists', () => {
    const moves = [move(1), move(3)];
    expect(postedPdfMovesToCheck([pdf(1), pdf(2), pdf(3)], moves).map((m) => m.id)).toEqual([1, 3]);
  });
});

describe('_unlink_except_posted_pdf_invoices (ir_attachment.py:9-15)', () => {
  test('restricts to posted Saudi moves', () => {
    const moves = [move(1), move(2, { state: 'draft' }), move(3, { countryCode: 'AE' }), move(4)];
    expect(restrictedPostedPdfMoves(moves).map((m) => m.id)).toEqual([1, 4]);
  });

  test('composes the ZATCA UserError message', () => {
    expect(postedPdfUnlinkErrorMessage([move(1), move(2)])).toBe(
      'The Invoice PDF(s) cannot be deleted according to ZATCA rules: INV-1.pdf, INV-2.pdf',
    );
    expect(postedPdfUnlinkErrorMessage([])).toBeNull();
  });
});
