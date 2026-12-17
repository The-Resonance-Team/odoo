// Pure port of the UBL document currency values of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py:515-521
//
// The currency record is reduced to its decimal places and name.

export interface CurrencyIdentity {
  readonly decimalPlaces: number;
  readonly name: string;
}

export interface CurrencyValuesInput {
  readonly useCompanyCurrency: boolean;
  readonly currency: CurrencyIdentity;
  readonly companyCurrency: CurrencyIdentity;
}

export interface CurrencyValues {
  readonly currencySuffix: string;
  readonly currencyDp: number;
  readonly currencyName: string;
}

/**
 * _add_document_currency_vals (account_edi_xml_ubl_20.py:515-521): the suffix,
 * decimals and name of the currency in use, the company one when asked.
 */
export function computeCurrencyVals(input: CurrencyValuesInput): CurrencyValues {
  const currency = input.useCompanyCurrency ? input.companyCurrency : input.currency;
  return {
    currencySuffix: input.useCompanyCurrency ? '' : '_currency',
    currencyDp: currency.decimalPlaces,
    currencyName: currency.name,
  };
}
