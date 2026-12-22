// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_move.py:140-150

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type UblCiiImportFileType,
} from '@odoo/addon-account-edi-ubl-cii';

/** The PINT AE customization ids, billing and self-billing. */
export const AE_PINT_BILLING_CUSTOMIZATION_ID = 'urn:peppol:pint:billing-1@ae-1';
export const AE_PINT_SELFBILLING_CUSTOMIZATION_ID = 'urn:peppol:pint:selfbilling-1@ae-1';

export type PintAeImportFileType = 'account.edi.xml.pint_ae' | UblCiiImportFileType;

/**
 * _get_import_file_type override (account_move.py:140-150): a document whose
 * CustomizationID is either PINT AE id is a PINT AE file, before the parent
 * attached-document/UBL/CII identification; anything else falls back on it.
 * The XML tree lookup is the caller's, the descriptor carries the values.
 */
export function classifyPintAeImportFileType(file: ImportFileDescriptor): PintAeImportFileType {
  if (
    file.customizationId === AE_PINT_BILLING_CUSTOMIZATION_ID ||
    file.customizationId === AE_PINT_SELFBILLING_CUSTOMIZATION_ID
  ) {
    return 'account.edi.xml.pint_ae';
  }
  return classifyUblCiiImportFileType(file);
}
