// Pure Flow 10 scope and validation decisions of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_move.py:17-19,567-603,604-741

import { E_INVOICING_ZONES, getTerritoryType } from './territories';
import { G1_05_RE, VALID_PDP_TAX_RATES } from './status-codes';

/** Length in code points, like Python len on a str. */
function codePointLength(value: string): number {
  return [...value].length;
}

/** Python str.isalpha for a two-letter country code. */
function isTwoLetters(value: string | null | undefined): boolean {
  return value != null && /^\p{L}+$/u.test(value) && codePointLength(value) === 2;
}

export interface PdpValidationTax {
  /** account.tax.amount_type: 'percent', 'fixed', ... */
  readonly amountType: string;
  readonly amount: number;
  readonly priceInclude: boolean;
  readonly isOss: boolean;
  readonly displayName: string;
}

export interface PdpValidationShipping {
  readonly street?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly hasCountry: boolean;
  readonly countryCode?: string | null;
}

export interface PdpValidationMove {
  readonly name?: string | null;
  readonly moveType: string;
  readonly isSelf: boolean;
  readonly partnerCountryCode?: string | null;
  readonly partnerShipping: PdpValidationShipping;
  /** invoice_line_ids.tax_ids.flatten_taxes_hierarchy() */
  readonly taxes: readonly PdpValidationTax[];
  readonly usesForeignVat: boolean;
}

export interface PdpValidationInput {
  readonly state: string;
  readonly reportType: 'transaction' | 'payment' | null;
  readonly companySiren: string | null | undefined;
  readonly transactionType: 'b2c' | 'b2bi' | null;
  readonly partner: {
    /** _l10n_fr_pdp_get_flow_10_identifier()[1] */
    readonly flow10Identifier: string | null | undefined;
    readonly countryInEurope: boolean;
    readonly vat: string | null | undefined;
    readonly vatValid: boolean;
    readonly displayName: string;
  };
  readonly companyPartnerVat: string | null | undefined;
  readonly companyPartnerDisplayName: string;
  /** self followed by _l10n_fr_pdp_get_referenced_documents(). */
  readonly moves: readonly PdpValidationMove[];
}

/** _l10n_fr_pdp_get_transaction_type (account_move.py:699-741). */
export function getTransactionType(input: {
  readonly companyCountryCode: string | null | undefined;
  readonly partnerCountryCode: string | null | undefined;
  readonly partnerVat: string | null | undefined;
  readonly operationType: 'sale' | 'purchase' | null | undefined;
  /** The country found from _deduce_country_code, when the partner has none. */
  readonly deducedPartnerCountryCode?: string | null;
}): 'b2c' | 'b2bi' | null {
  if (!input.operationType) {
    return null;
  }
  if (
    input.operationType === 'sale' &&
    (!input.partnerVat || codePointLength(input.partnerVat) === 1)
  ) {
    return 'b2c';
  }
  let partnerCountryCode = input.partnerCountryCode;
  if (!partnerCountryCode) {
    partnerCountryCode = input.deducedPartnerCountryCode ?? null;
    if (!partnerCountryCode) {
      return null;
    }
  }
  const companyTerritoryType = getTerritoryType(input.companyCountryCode);
  const partnerTerritoryType = getTerritoryType(partnerCountryCode);
  if (!partnerTerritoryType || !companyTerritoryType) {
    return 'b2bi';
  }
  if (E_INVOICING_ZONES.has(companyTerritoryType) && E_INVOICING_ZONES.has(partnerTerritoryType)) {
    return null;
  }
  return 'b2bi';
}

/** _l10n_fr_pdp_is_exempt_from_reporting (account_move.py:588-603). */
export function isExemptFromReporting(
  lines: readonly {
    readonly taxes: readonly {
      readonly countryCode?: string | null;
      readonly taxCategoryCode?: string | null;
      readonly exemptionReasonCode?: string | null;
    }[];
  }[],
): boolean {
  if (!lines.length) {
    return false;
  }
  return lines.every(
    (line) =>
      line.taxes.length > 0 &&
      line.taxes.every(
        (tax) =>
          tax.countryCode === 'FR' &&
          tax.taxCategoryCode === 'E' &&
          ['VATEX-FR-CGI261', 'VATEX-EU-132', 'VATEX-EU-135'].some((prefix) =>
            (tax.exemptionReasonCode ?? '').startsWith(prefix),
          ),
      ),
  );
}

/** _l10n_fr_pdp_uses_foreign_vat (account_move.py:690-698). */
export function usesForeignVat(input: {
  readonly isSale: boolean;
  readonly foreignVat: string | null | undefined;
  readonly taxCountryId: number | string;
  readonly companyFiscalCountryId: number | string;
}): boolean {
  return Boolean(
    input.isSale && input.foreignVat && input.taxCountryId !== input.companyFiscalCountryId,
  );
}

/**
 * _get_l10n_fr_pdp_errors (account_move.py:604-682): the Flow 10 validation
 * errors, in Odoo's order. Tariff and address checks only run for B2BI
 * transactions; payment moves are never checked.
 */
export function getPdpValidationErrors(input: PdpValidationInput): string[] {
  if (input.state !== 'posted' || input.reportType === 'payment') {
    return [];
  }
  const errors: string[] = [];
  const transactionType = input.transactionType;

  if (!input.companySiren) {
    errors.push('The company SIREN is missing or invalid.');
  }

  if (transactionType === 'b2bi') {
    if (!input.partner.flow10Identifier) {
      errors.push(
        input.partner.countryInEurope
          ? 'The partner VAT number is required for EU e-reporting.'
          : 'The partner identifier required for Flow 10 is missing.',
      );
    }
    if (!input.partner.vatValid) {
      errors.push('Invalid partner VAT (' + (input.partner.vat ?? '') + ').');
    }
    for (const vatPartner of [
      { vat: input.companyPartnerVat, displayName: input.companyPartnerDisplayName },
      { vat: input.partner.vat, displayName: input.partner.displayName },
    ]) {
      if (codePointLength(vatPartner.vat ?? '') > 18) {
        errors.push('VAT number for ' + vatPartner.displayName + ' must not exceed 18 characters.');
      }
    }
  }

  for (const move of input.moves) {
    if (!move || move.moveType === 'entry') {
      continue;
    }
    const refMove = move.isSelf ? '' : ' in referenced move ' + (move.name ?? '');
    if (!move.name || !G1_05_RE.test(move.name)) {
      errors.push('Move name is not valid' + refMove + '.');
    }
    for (const tax of move.taxes) {
      if (tax.amountType === 'fixed' && tax.amount >= 0 && !tax.priceInclude) {
        continue;
      }
      const isValidForeignRate =
        tax.amountType === 'percent' &&
        tax.amount >= 0 &&
        tax.amount <= 100 &&
        (tax.isOss || move.usesForeignVat);
      if (
        tax.amountType === 'fixed' ||
        (!VALID_PDP_TAX_RATES.has(tax.amount) && !isValidForeignRate)
      ) {
        errors.push(
          'Tax ' + tax.displayName + ' is not supported by French e-reporting' + refMove + '.',
        );
      }
    }
    if (transactionType === 'b2bi') {
      if (!isTwoLetters(move.partnerCountryCode)) {
        errors.push('Partner country code must contain two letters' + refMove + '.');
      }
      const shipping = move.partnerShipping;
      if (!shipping.street) {
        errors.push('Missing address street (line 1)' + refMove + '.');
      }
      if (!shipping.city) {
        errors.push('Missing address city' + refMove + '.');
      }
      if (!shipping.zip) {
        errors.push('Missing address zip code' + refMove + '.');
      } else if (codePointLength(shipping.zip) > 10) {
        errors.push('Address zip code must not exceed 10 characters' + refMove + '.');
      }
      if (!shipping.hasCountry) {
        errors.push('Missing address country' + refMove + '.');
      } else if (!isTwoLetters(shipping.countryCode)) {
        errors.push('Address country code must contain two letters' + refMove + '.');
      }
    }
  }
  return errors;
}

/** The lazy branch of _get_l10n_fr_pdp_errors (account_move.py:680-682). */
export function getFirstPdpValidationError(input: PdpValidationInput): string | null {
  return getPdpValidationErrors(input)[0] ?? null;
}
