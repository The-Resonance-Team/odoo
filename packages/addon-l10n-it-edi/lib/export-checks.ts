// FatturaPA base export checks.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_base_export_check         :2185-2214
//   _l10n_it_edi_export_taxes_check        :2216-2224
//   _l10n_it_edi_check_lines_for_tax_kind  :2226-2246
//   _l10n_it_edi_build_move_error          :2175-2183
//
// The action dict of _l10n_it_edi_build_move_error opens a view on a
// recordset; here an error carries the indexes of the records instead.

import { simplifiedChecks, type ItSimplifiedMove } from './export-decisions';

export interface ItMoveError {
  readonly message: string;
  readonly level: string;
  readonly records: readonly number[];
}

export interface ItBaseExportMove extends ItSimplifiedMove {
  readonly hasPdfWithoutEdiAttachment: boolean;
  readonly servicesOrGoods: string | false;
  readonly partnerIsPublicAdministration: boolean;
  readonly partnerPaIndex?: string | false | null;
  readonly originDocumentType?: string | false | null;
  readonly originDocumentDate?: Date | null;
  readonly cig?: string | false | null;
  readonly cup?: string | false | null;
  readonly isSimplifiedDocumentType: boolean;
  readonly partnerSimplifiedCheckKeys?: readonly string[];
}

/**
 * _l10n_it_edi_base_export_check (:2185-2214): the PDF, reverse-charge mix,
 * PA origin document and CIG/CUP checks, then the simplified ones.
 * `today` is the context date.
 */
export function baseExportCheck(
  moves: readonly ItBaseExportMove[],
  today: Date,
): Record<string, ItMoveError | { message: string; level: string }> {
  const errors: Record<string, ItMoveError | { message: string; level: string }> = {};
  const indexesWhere = (predicate: (move: ItBaseExportMove) => boolean): number[] =>
    moves.map((move, index) => (predicate(move) ? index : -1)).filter((index) => index >= 0);

  const pdfMoves = indexesWhere((move) => move.hasPdfWithoutEdiAttachment);
  if (pdfMoves.length) {
    errors.l10n_it_edi_pdf_already_generated = {
      message:
        'Please delete the PDF attachment before sending to the SDI. Odoo will regenerate the PDF, making sure everything is consistent with the XML.',
      level: 'warning',
      records: pdfMoves,
    };
  }

  const mixedMoves = indexesWhere((move) => move.isSelfInvoice && move.servicesOrGoods === 'both');
  if (mixedMoves.length) {
    errors.l10n_it_edi_move_rc_mixed_product_types = {
      message: 'Cannot apply Reverse Charge to bills which contains both services and goods.',
      level: 'warning',
      records: mixedMoves,
    };
  }

  const paMoves = indexesWhere((move) => move.partnerIsPublicAdministration);
  const missingOrigin = paMoves.filter((index) => !moves[index].originDocumentType);
  if (missingOrigin.length) {
    errors.move_missing_origin_document = {
      message:
        'Partner(s) belongs to the Public Administration, please fill out Origin Document Type field in the Electronic Invoicing tab.',
      level: 'warning',
      records: missingOrigin,
    };
  }
  const futureOrigin = paMoves.filter((index) => {
    const date = moves[index].originDocumentDate;
    return date && date.getTime() > today.getTime();
  });
  if (futureOrigin.length) {
    errors.l10n_it_edi_move_future_origin_document_date = {
      message: 'The Origin Document Date cannot be in the future.',
      level: 'warning',
      records: futureOrigin,
    };
  }

  const sevenCharMoves = indexesWhere((move) => (move.partnerPaIndex || '').length === 7);
  const missingOriginField = sevenCharMoves.filter(
    (index) => !moves[index].originDocumentType && (moves[index].cig || moves[index].cup),
  );
  if (missingOriginField.length) {
    errors.move_missing_origin_document_field = {
      message:
        'CIG/CUP fields of partner(s) are present, please fill out Origin Document Type field in the Electronic Invoicing tab.',
      level: 'warning',
      records: missingOriginField,
    };
  }

  const simplifiedIndexes = indexesWhere((move) => move.isSimplifiedDocumentType);
  if (simplifiedIndexes.length) {
    const simplifiedMoves = simplifiedIndexes.map((index) => moves[index]);
    const remap = (records: readonly number[]): number[] =>
      records.map((record) => simplifiedIndexes[record]);
    for (const [key, error] of Object.entries(simplifiedChecks(simplifiedMoves))) {
      errors[key] = { ...error, records: remap(error.records) };
    }
    for (const moveIndex of simplifiedIndexes) {
      const keys = moves[moveIndex].partnerSimplifiedCheckKeys || [];
      if (keys.length) {
        const existing = errors.l10n_it_edi_partner_simplified;
        const records =
          existing && 'records' in existing ? [...existing.records, moveIndex] : [moveIndex];
        errors.l10n_it_edi_partner_simplified = {
          message:
            'Simplified Invoices (TD07, TD08, TD09) can only be used with domestic partners that do not belong to the Public Administration. Please issue an ordinary invoice instead.',
          level: 'warning',
          records,
        };
      }
    }
  }
  return errors;
}

export interface ItTaxLineCheck {
  readonly displayType: string;
  /** Per tax kind, how many taxes the line carries. */
  readonly taxCounts: Readonly<Record<string, number>>;
}

/**
 * _l10n_it_edi_check_lines_for_tax_kind (:2226-2246): every product line
 * must carry between `minLen` and `maxLen` taxes of that kind.
 */
export function checkLinesForTaxKind(
  lines: readonly ItTaxLineCheck[],
  kindCode: string,
  kindDesc: string,
  minLen = 1,
  maxLen = 1,
): Record<string, { message: string }> {
  const invalid = lines.some((line) => {
    if (line.displayType !== 'product') return false;
    const count = line.taxCounts[kindCode] || 0;
    return !(minLen <= count && count <= maxLen);
  });
  if (!invalid) return {};
  const number = minLen === 1 ? 'exactly' : 'at most';
  return {
    [`l10n_it_edi_move_${kindCode}_tax_per_line`]: {
      message: `Invoices must have ${number} one ${kindDesc} tax set per line.`,
    },
  };
}

/**
 * _l10n_it_edi_export_taxes_check (:2216-2224): exactly one VAT, at most one
 * withholding (ENASARCO excluded) and at most two pension fund taxes per
 * product line.
 */
export function exportTaxesCheck(
  lines: readonly ItTaxLineCheck[],
): Record<string, { message: string }> {
  return {
    ...checkLinesForTaxKind(lines, 'vat', 'VAT', 1, 1),
    ...checkLinesForTaxKind(lines, 'withholding_no_enasarco', 'Withholding', 0, 1),
    ...checkLinesForTaxKind(lines, 'pension_fund', 'Pension Fund', 0, 2),
  };
}
