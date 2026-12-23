// Pure port of the JP PINT import file identification of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_move.py:7-14
//
// The XML tree is reduced to the values the decision reads (the base package's
// ImportFileDescriptor); the JP customization id identifies the file before
// the generic UBL/CII classification runs.

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type UblCiiImportFileType,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_JP_CUSTOMIZATION_ID } from './pint-jp';

export type PintJpImportFileType = 'account.edi.xml.pint_jp' | UblCiiImportFileType;

/**
 * _get_import_file_type (account_move.py:7-14): a file whose CustomizationID
 * is the JP PINT billing id is a PINT JP file; anything else falls back on the
 * UBL/CII classification.
 */
export function classifyPintJpImportFileType(file: ImportFileDescriptor): PintJpImportFileType {
  if (file.customizationId === PINT_JP_CUSTOMIZATION_ID) {
    return 'account.edi.xml.pint_jp';
  }
  return classifyUblCiiImportFileType(file);
}
