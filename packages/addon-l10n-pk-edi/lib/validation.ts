// Per-record export validation of the PK e-invoicing.
// Source: odoo-old/addons/l10n_pk_edi/ at Odoo 20 commit 67611077d3ee; each
// function's doc comment names its file and lines. `_group_by_error_code`
// returns one error tuple per record (or False): these return it as data.

import { pkAuthToken } from './decisions';
import { pyTruthy } from './py';

export type PkAlertLevel = 'danger' | 'warning' | 'info';

/** The dict form of Odoo's `(('message', ...), ('error_code', ...), ('level', ...))` tuple. */
export interface PkErrorTuple {
  readonly message: string;
  readonly errorCode: string;
  readonly level: PkAlertLevel;
}

export interface PkMoveValidationInput {
  readonly moveType: string;
  readonly hasDebitOrigin: boolean;
  readonly refundReason?: string | false | null;
}

/**
 * account.move._group_by_error_code (models/account_move.py:114-122): a
 * refunding/cancelling out invoice with a debit origin needs a cancellation
 * reason.
 */
export function pkMoveError(input: PkMoveValidationInput): PkErrorTuple | null {
  if (input.moveType === 'out_invoice' && input.hasDebitOrigin && !input.refundReason) {
    return {
      message: 'A cancellation reason is required for refunding or cancelling an e-invoice.',
      errorCode: 'l10n_pk_edi_cancel_reason_missing',
      level: 'danger',
    };
  }
  return null;
}

export interface PkCompanyValidationInput {
  readonly vat: string | false | null;
  readonly street: string | false | null;
  readonly city: string | false | null;
  readonly stateId: unknown;
  readonly countryId: unknown;
  readonly testMode: boolean;
  readonly testToken: string | false | null;
  readonly productionToken: string | false | null;
}

/**
 * res.company._group_by_error_code (models/res_company.py:173-197), in Odoo's
 * order: the business number, then the complete address, then the auth token
 * of the active mode (the message names Testing or Production).
 */
export function pkCompanyError(input: PkCompanyValidationInput): PkErrorTuple | null {
  if (!input.vat) {
    return {
      message: 'Company/ies should have a Business Identification Number.',
      errorCode: 'l10n_pk_edi_company_vat_missing',
      level: 'danger',
    };
  }
  if (![input.street, input.city, input.stateId, input.countryId].every(pyTruthy)) {
    return {
      message:
        'Company/ies should have a complete address, verify their Street, City, State and Country.',
      errorCode: 'l10n_pk_edi_company_address_missing',
      level: 'danger',
    };
  }
  if (!pkAuthToken(input)) {
    const tokenName = input.testMode ? 'Testing' : 'Production';
    return {
      message: `Configure the EDI ${tokenName} Auth Token to enable e-invoicing.`,
      errorCode: 'l10n_pk_edi_company_auth_key_missing',
      level: 'danger',
    };
  }
  return null;
}

export interface PkPartnerValidationInput {
  readonly street: string | false | null;
  readonly city: string | false | null;
  readonly stateId: unknown;
  readonly countryId: unknown;
  readonly fbrStatus: string | false | null;
  readonly displayName: string;
}

/**
 * res.partner._group_by_error_code (models/res_partner.py:28-42): the complete
 * address first, then an unchecked FBR registration status (the message embeds
 * the partner's display name).
 */
export function pkPartnerError(input: PkPartnerValidationInput): PkErrorTuple | null {
  if (![input.street, input.city, input.stateId, input.countryId].every(pyTruthy)) {
    return {
      message:
        'Partner(s) should have a complete address, verify their Street, City, State and Country.',
      errorCode: 'l10n_pk_edi_partner_address_missing',
      level: 'danger',
    };
  }
  if (input.fbrStatus === 'not_checked') {
    return {
      message: `The FBR Registration Status for '${input.displayName}' is not checked. Please verify their status before proceeding.`,
      errorCode: 'l10n_pk_edi_partner_fbr_status_not_checked',
      level: 'danger',
    };
  }
  return null;
}

export interface PkProductValidationInput {
  readonly hsCode: string | false | null;
  readonly saleType: string | false | null;
}

// Python str.isdigit also accepts non-ASCII digits; HS codes are ASCII in
// practice, so only [0-9] is accepted here.
function isAsciiDigits(value: string): boolean {
  return /^[0-9]+$/.test(value);
}

/**
 * product.product._group_by_error_code (models/product_product.py:11-28):
 * both the HS code and the sale type are required, and the HS code without
 * its dot and spaces must be exactly 8 digits.
 */
export function pkProductError(input: PkProductValidationInput): PkErrorTuple | null {
  if (!input.hsCode || !input.saleType) {
    return {
      message: 'Product(s) must have a HS Code, and Sale Type.',
      errorCode: 'product_value_missing',
      level: 'danger',
    };
  }
  const hsCodeDigits = input.hsCode.replaceAll('.', '').replaceAll(' ', '');
  if (!(isAsciiDigits(hsCodeDigits) && hsCodeDigits.length === 8)) {
    return {
      message: 'Product(s) has an invalid HS Code. It must be 8 digits (e.g. 0101.2100).',
      errorCode: 'product_hscode_invalid',
      level: 'danger',
    };
  }
  return null;
}

export interface PkUomValidationInput {
  readonly uomCode: string | false | null;
}

/** uom.uom._group_by_error_code (models/uom_uom.py:50-59): an FBR UoM code is required. */
export function pkUomError(input: PkUomValidationInput): PkErrorTuple | null {
  if (!input.uomCode) {
    return {
      message: 'UOM(s) must have a FBR UoM Code.',
      errorCode: 'uom_fbr_code_missing',
      level: 'danger',
    };
  }
  return null;
}
