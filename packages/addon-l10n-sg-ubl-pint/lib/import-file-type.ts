// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_move.py:17-24

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type UblCiiImportFileType,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_SG_BUILDER, PINT_SG_CUSTOMIZATION_ID } from './constants';

export type PintSgImportFileType = typeof PINT_SG_BUILDER | UblCiiImportFileType;

/**
 * _get_import_file_type (account_move.py:17-24): a document whose
 * CustomizationID is the PINT SG billing id is a PINT SG file, before the
 * parent attached-document/CII/UBL branches; anything else falls back on the
 * UBL/CII identification. Odoo's `tree is not None` guard collapses into a
 * null customization id in the descriptor.
 */
export function classifyPintSgImportFileType(file: ImportFileDescriptor): PintSgImportFileType {
  if (file.customizationId === PINT_SG_CUSTOMIZATION_ID) {
    return PINT_SG_BUILDER;
  }
  return classifyUblCiiImportFileType(file);
}
