// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_move.py:7-14

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type UblCiiImportFileType,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_MY_BUILDER, PINT_MY_CUSTOMIZATION_ID } from './constants';

export type PintMyImportFileType = typeof PINT_MY_BUILDER | UblCiiImportFileType;

/**
 * _get_import_file_type (account_move.py:7-14): a document whose
 * CustomizationID is the PINT MY billing id is a PINT MY file; anything else
 * falls back on the UBL/CII identification. Odoo's `tree is not None` guard
 * collapses into a null customization id in the descriptor.
 */
export function classifyPintMyImportFileType(file: ImportFileDescriptor): PintMyImportFileType {
  if (file.customizationId === PINT_MY_CUSTOMIZATION_ID) {
    return PINT_MY_BUILDER;
  }
  return classifyUblCiiImportFileType(file);
}
