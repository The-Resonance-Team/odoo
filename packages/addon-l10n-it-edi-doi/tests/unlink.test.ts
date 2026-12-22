import { describe, expect, test } from 'bun:test';
import {
  declarationFiscalPositionUnlinkError,
  declarationLinkedUnlinkError,
  declarationTaxUnlinkError,
  DOI_UNLINK_MESSAGES,
} from '@odoo/addon-l10n-it-edi-doi';

describe('unlink guards', () => {
  test('the company declaration tax cannot be deleted', () => {
    // account_tax.py:8-12.
    expect(declarationTaxUnlinkError(3, 3)).toBe(DOI_UNLINK_MESSAGES.tax);
    expect(declarationTaxUnlinkError(4, 3)).toBeNull();
    expect(declarationTaxUnlinkError(3, null)).toBeNull();
  });

  test('the company declaration fiscal position cannot be deleted', () => {
    // account_fiscal_position.py:10-14.
    expect(declarationFiscalPositionUnlinkError(9, 9)).toBe(DOI_UNLINK_MESSAGES.fiscalPosition);
    expect(declarationFiscalPositionUnlinkError(8, 9)).toBeNull();
    expect(declarationFiscalPositionUnlinkError(9, null)).toBeNull();
  });

  test('a declaration used on a document cannot be deleted', () => {
    // declaration_of_intent.py:253-256.
    expect(declarationLinkedUnlinkError(1, 0)).toBe(DOI_UNLINK_MESSAGES.linked);
    expect(declarationLinkedUnlinkError(0, 1)).toBe(DOI_UNLINK_MESSAGES.linked);
    expect(declarationLinkedUnlinkError(0, 0)).toBeNull();
  });
});
