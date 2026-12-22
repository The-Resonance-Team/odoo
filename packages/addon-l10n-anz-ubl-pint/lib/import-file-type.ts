// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_move.py:7-14

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type UblCiiImportFileType,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_ANZ_CUSTOMIZATION_ID } from './constants';

export type PintAnzImportFileType = 'account.edi.xml.pint_anz' | UblCiiImportFileType;

/**
 * _get_import_file_type (account_move.py:7-14): a document whose
 * CustomizationID is the PINT A-NZ billing id is a PINT A-NZ file; anything
 * else falls back on the UBL/CII identification. Odoo's `tree is not None`
 * guard collapses into a null customization id in the descriptor.
 */
export function classifyPintAnzImportFileType(file: ImportFileDescriptor): PintAnzImportFileType {
  if (file.customizationId === PINT_ANZ_CUSTOMIZATION_ID) {
    return 'account.edi.xml.pint_anz';
  }
  return classifyUblCiiImportFileType(file);
}
