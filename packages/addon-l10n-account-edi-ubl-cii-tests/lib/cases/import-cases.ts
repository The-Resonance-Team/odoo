// The import expectations of Odoo 20 l10n_account_edi_ubl_cii_tests,
// transcribed from _assert_imported_invoice_from_file calls in its test files.

import type { ImportCase } from './import-case';
import { CII_IMPORT_CASES } from './import-cases-cii';
import { UBL_IMPORT_CASES } from './import-cases-ubl';

export type { ExpectedInvoiceValues, ImportCase, ImportMoveType } from './import-case';

export const IMPORT_CASES: readonly ImportCase[] = [...UBL_IMPORT_CASES, ...CII_IMPORT_CASES];
