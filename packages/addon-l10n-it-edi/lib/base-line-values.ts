// FatturaPA DettaglioLinee values.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_add_base_lines_xml_values  :506-587
//   _l10n_it_edi_get_oss_line_values        :684-708
//
// Records, tax searches and QWeb rendering are the caller's.

import type { ItBaseLineGroupingKey } from './grouping';
import { pythonFloatStr } from './py-format';

export interface ItBaseLineXmlInput {
  /** The line label (without the product code). */
  readonly label: string;
  readonly discount: number;
  readonly quantity: number;
  readonly grossPriceSubtotal: number;
  /** Currency rate; 1 in company currency. */
  readonly rate: number;
  readonly isCompanyCurrency: boolean;
  readonly currencyName?: string;
  readonly invoiceDate?: Date | null;
  /** The line's own price_subtotal, for the down payment description. */
  readonly recordPriceSubtotal: number;
  /** tax_details raw_total_excluded_currency. */
  readonly priceSubtotal: number;
  /** tax_details raw_total_excluded. */
  readonly rawTotalExcluded: number;
  readonly downpaymentMoveNames?: readonly string[];
  readonly isDownpayment: boolean;
  /** The VAT tax's exemption reason, if any. */
  readonly vatTaxExemptReason?: string | false | null;
  /** Digits of the quantity field, capped at 8 by the FatturaPA template. */
  readonly quantityPrecisionDigits: number;
}

export interface ItBaseLineXmlValues {
  readonly numeroLinea: number;
  readonly descrizione: string;
  readonly prezzoUnitario: number;
  readonly scontoMaggiorazioneList: readonly {
    readonly tipo: 'SC' | 'MG';
    readonly percentuale: number;
    readonly importo: null;
  }[];
  readonly aliquotaIvaList: number[];
  readonly natura: string | null;
  readonly altriDatiGestionaliList: readonly {
    readonly tipoDato: string;
    readonly riferimentoTesto: string | null;
    readonly riferimentoNumero: number | null;
    readonly riferimentoData: Date | null;
  }[];
  readonly prezzoTotale: number;
  readonly quantita: number;
  readonly quantitaPd: number;
  readonly ritenuta: null;
}

/**
 * _l10n_it_edi_add_base_lines_xml_values (:506-587): the DettaglioLinee values
 * of one base line. The down payment references and the VAT cache are inputs.
 */
export function baseLineXmlValues(
  baseLine: ItBaseLineXmlInput,
  aggregatedValues: readonly ItBaseLineGroupingKey[],
  lineNumber: number,
): ItBaseLineXmlValues {
  let description = baseLine.label.replace(/\n/g, ' ');
  if (
    !baseLine.isDownpayment &&
    baseLine.priceSubtotal < 0 &&
    baseLine.downpaymentMoveNames?.length
  ) {
    const names = baseLine.downpaymentMoveNames.join(', ');
    description = `${description}${description ? ', ' : ''}${names}`;
  }
  // Workaround for the Tax Agency portal bug: no line breaks.
  description = (description && description.trim()) || 'NO NAME';

  let priceUnit = baseLine.quantity ? baseLine.grossPriceSubtotal / baseLine.quantity : 0.0;
  if (!baseLine.isCompanyCurrency) priceUnit /= baseLine.rate;

  const discountList = baseLine.discount
    ? [
        {
          tipo: (baseLine.discount > 0 ? 'SC' : 'MG') as 'SC' | 'MG',
          percentuale: Math.abs(baseLine.discount),
          importo: null,
        },
      ]
    : [];

  const rates: number[] = [];
  for (const groupingKey of aggregatedValues) {
    if (!groupingKey || groupingKey.skip) continue;
    rates.push(groupingKey.taxAmountTypeField === 'percent' ? groupingKey.taxAmountField : 0.0);
  }

  const otherDataList: ItBaseLineXmlValues['altriDatiGestionaliList'][number][] = [];
  if (!baseLine.isCompanyCurrency) {
    otherDataList.push({
      tipoDato: 'DIVISA',
      riferimentoTesto: baseLine.currencyName || null,
      riferimentoNumero: baseLine.priceSubtotal,
      riferimentoData: null,
    });
    otherDataList.push({
      tipoDato: 'CAMBIO',
      riferimentoTesto: null,
      riferimentoNumero: baseLine.rate,
      riferimentoData: baseLine.invoiceDate || null,
    });
  }

  return {
    numeroLinea: lineNumber,
    descrizione: description,
    prezzoUnitario: priceUnit,
    scontoMaggiorazioneList: discountList,
    aliquotaIvaList: rates,
    natura: baseLine.vatTaxExemptReason || null,
    altriDatiGestionaliList: otherDataList,
    prezzoTotale: baseLine.rawTotalExcluded,
    quantita: baseLine.quantity,
    quantitaPd: Math.min(baseLine.quantityPrecisionDigits, 8),
    ritenuta: null,
  };
}

/**
 * _l10n_it_edi_get_oss_line_values (:684-708): an OSS VAT line is split in the
 * N7 exempt original and a 22% line collecting the foreign VAT. The new line
 * is a copy with the `_vat` id suffix; the record creation is the caller's.
 */
export function ossLineValues<
  Id,
  TaxId,
  T extends {
    readonly id?: Id;
    readonly quantity: number;
    readonly priceUnit: number;
    readonly discount: number;
  },
>(input: {
  readonly amlId: Id;
  readonly baseLine: T;
  readonly vatTax: { readonly amount: number; readonly countryCode: string };
  readonly n7TaxId: TaxId;
  readonly n22TaxId: TaxId;
}): [
  T & { readonly taxIds: TaxId },
  T & {
    readonly id: string;
    readonly name: string;
    readonly taxIds: TaxId;
    readonly priceUnit: number;
    readonly quantity: number;
    readonly discount: number;
  },
] {
  const baseLine = { ...input.baseLine, taxIds: input.n7TaxId };
  const taxAmount =
    input.baseLine.priceUnit *
    (1 - input.baseLine.discount / 100.0) *
    (input.vatTax.amount / 100.0);
  const description = `VAT ${input.vatTax.countryCode} ${pythonFloatStr(taxAmount)} collected via OSS`;
  const vatLine = {
    ...baseLine,
    id: `${input.baseLine.id ?? input.amlId}_vat`,
    name: description,
    taxIds: input.n22TaxId,
    priceUnit: taxAmount,
    quantity: input.baseLine.quantity,
    discount: 0.0,
  };
  return [baseLine, vatLine];
}
