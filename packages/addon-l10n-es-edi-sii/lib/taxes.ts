/**
 * SII tax breakdown.
 *
 * Port of `_l10n_es_edi_get_invoices_tax_details_info`
 * (l10n_es_edi_sii/models/account_move.py:651-741) on top of pkg-tax, which
 * ports the `_prepare_invoice_aggregated_taxes` machinery it calls
 * (account/models/account_move.py:5154-5280). The grouping key, the filters,
 * the recargo pairing and the SII node shapes are transcribed from Odoo.
 */
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';
import {
  aggregateBaseLineTaxDetails,
  aggregateBaseLines,
  computeBaseLinesTaxDetails,
} from '@odoo/pkg-tax';
import type { BaseLineTaxData, BaseLineWithDetails, LineAggregate } from '@odoo/pkg-tax';

import { flattenTaxes } from './tax-hierarchy';
import type { SiiTaxMeta, SiiTaxOrGroup } from './types';
import type {
  SiiTaxDetailsInfo,
  SiiTaxDetailsOptions,
  SiiTaxDetailsResult,
  SiiTaxGroupingKey,
  SiiVatDetail,
} from './tax-details-types';

export type {
  SiiExentaDetail,
  SiiTaxDetailsInfo,
  SiiTaxDetailsOptions,
  SiiTaxDetailsResult,
  SiiTaxDetailsTotals,
  SiiTaxGroupingKey,
  SiiVatDetail,
} from './tax-details-types';

export { flattenTaxes } from './tax-hierarchy';

const round2 = (value: number): number => roundCurrency(value, 0.01);

/** Python's `math.copysign`: magnitude of the first value, sign of the second. */
const copysign = (value: number, signSource: number): number =>
  Math.abs(value) * (signSource < 0 || Object.is(signSource, -0) ? -1 : 1);

const metaOf = (metaById: ReadonlyMap<number, SiiTaxMeta>, taxId: number): SiiTaxMeta =>
  metaById.get(taxId) ?? {};
/**
 * The `_l10n_es_edi_get_invoices_tax_details_info` result. `filter_invl_to_apply`
 * is applied to the lines before pkg-tax computes the tax details; the tax-value
 * filter (`filter_tax_values_to_apply`) drops reverse-charge taxes, -100% taxes
 * and `ignore` taxes exactly like Odoo.
 */
export function invoiceTaxDetailsInfo(options: SiiTaxDetailsOptions): SiiTaxDetailsResult {
  const { lines, company, isSaleDocument, isRefund } = options;
  const metaById = new Map<number, SiiTaxMeta>();
  for (const tax of options.taxPool ?? []) metaById.set(tax.id, tax);
  for (const line of lines) for (const tax of flattenTaxes(line.taxes)) metaById.set(tax.id, tax);

  const filteredLines = lines.filter((line) => {
    const types = flattenTaxes(line.taxes).map(
      (tax) => metaOf(metaById, tax.id).l10nEsType ?? null,
    );
    // full_filter_invl_to_apply: `all(t == 'ignore')` is True for an empty list too.
    if (types.length === 0 || types.every((type) => type === 'ignore')) return false;
    return options.filterInvoiceLine ? options.filterInvoiceLine(line) : true;
  });

  const baseLines = computeBaseLinesTaxDetails(filteredLines, company);
  // filter_tax_values_to_apply: reverse-charge counterpart, -100% and ignore taxes.
  const keepTaxData = (taxData: BaseLineTaxData): boolean =>
    !taxData.isReverseCharge &&
    taxData.tax.amount !== -100.0 &&
    metaOf(metaById, taxData.tax.id).l10nEsType !== 'ignore';

  const groupingFunction = (
    _baseLine: BaseLineWithDetails,
    taxData: BaseLineTaxData | null,
  ): SiiTaxGroupingKey | null => {
    if (!taxData || !keepTaxData(taxData)) return null;
    const meta = metaOf(metaById, taxData.tax.id);
    const l10nEsType = meta.l10nEsType ?? null;
    const l10nEsExemptReason = l10nEsType === 'exento' ? (meta.l10nEsExemptReason ?? null) : null;
    const l10nEsBienInversion = meta.l10nEsBienInversion ?? false;
    const appliedTaxAmount = taxData.tax.amount;
    return {
      key: `${appliedTaxAmount}|${l10nEsType}|${l10nEsExemptReason}|${l10nEsBienInversion}`,
      appliedTaxAmount,
      l10nEsType,
      l10nEsExemptReason,
      l10nEsBienInversion,
    };
  };

  const documentAggregate = aggregateBaseLines(baseLines, groupingFunction);
  // The totals use Odoo's `total_grouping_function`: one group for every kept
  // tax. A base amount is only counted once per base line and group, so a
  // retention does not add its base a second time (see _round_tax_details).
  const totalAggregate = aggregateBaseLines(baseLines, (_baseLine, taxData) =>
    taxData && keepTaxData(taxData) ? { key: 'total' } : null,
  );

  // Recargo de equivalencia is reported inside the main IVA. Collect its amount
  // per (main tax type, main tax amount), exactly like Odoo's first loop.
  const recargoDetails = new Map<string, { taxAmount: number; appliedTaxAmount: number }>();
  for (const baseLine of baseLines) {
    const taxes = flattenTaxes(baseLine.taxes as readonly SiiTaxOrGroup[]);
    const recargoTax = taxes.find((tax) => metaOf(metaById, tax.id).l10nEsType === 'recargo');
    if (!recargoTax || taxes.length === 0) continue;

    const mainTax = taxes.find((tax) =>
      ['sujeto', 'sujeto_isp'].includes(metaOf(metaById, tax.id).l10nEsType ?? ''),
    );
    const aggregated: Map<
      string | null,
      LineAggregate<SiiTaxGroupingKey>
    > = aggregateBaseLineTaxDetails(baseLine, groupingFunction);
    let recargoValues: LineAggregate<SiiTaxGroupingKey> | undefined;
    for (const values of aggregated.values()) {
      const key = values.groupingKey;
      if (key && key.l10nEsType === 'recargo' && key.appliedTaxAmount === recargoTax.amount) {
        recargoValues = values;
        break;
      }
    }
    // Odoo's next(iter(...)) would raise StopIteration here; an unmatched
    // recargo simply contributes nothing in this port.
    if (!recargoValues || !recargoValues.groupingKey) continue;

    const dictKey = `${mainTax ? (metaOf(metaById, mainTax.id).l10nEsType ?? null) : null}|${mainTax?.amount ?? 0}`;
    const entry = recargoDetails.get(dictKey) ?? { taxAmount: 0, appliedTaxAmount: 0 };
    entry.taxAmount += recargoValues.taxAmount;
    entry.appliedTaxAmount = recargoValues.groupingKey.appliedTaxAmount;
    recargoDetails.set(dictKey, entry);
  }

  const sign = isRefund ? -1 : 1;
  let taxAmountDeductible = 0;
  let taxAmountRetention = 0;
  let baseAmountNotSubject = 0;
  let baseAmountNotSubjectLoc = 0;
  const S1List: SiiVatDetail[] = [];
  const S2List: SiiVatDetail[] = [];
  const taxDetailsInfo: SiiTaxDetailsInfo = {};

  for (const values of documentAggregate.values()) {
    const key = values.groupingKey;
    if (!key) continue;
    const recargo = recargoDetails.get(`${key.l10nEsType}|${key.appliedTaxAmount}`);

    if (isSaleDocument) {
      switch (key.l10nEsType) {
        case 'sujeto':
        case 'sujeto_isp': {
          taxAmountDeductible += values.taxAmount;
          const baseAmount = sign * values.baseAmount;
          const taxInfo: SiiVatDetail = {
            TipoImpositivo: key.appliedTaxAmount,
            BaseImponible: round2(baseAmount),
            CuotaRepercutida: round2(copysign(values.taxAmount, baseAmount)),
          };
          if (recargo) {
            taxInfo.CuotaRecargoEquivalencia = round2(sign * recargo.taxAmount);
            taxInfo.TipoRecargoEquivalencia = recargo.appliedTaxAmount;
          }
          if (key.l10nEsType === 'sujeto') S1List.push(taxInfo);
          else S2List.push(taxInfo);
          break;
        }
        case 'exento': {
          const sujeta = (taxDetailsInfo.Sujeta ??= {});
          const exenta = (sujeta.Exenta ??= { DetalleExenta: [] });
          exenta.DetalleExenta.push({
            BaseImponible: round2(sign * values.baseAmount),
            CausaExencion: key.l10nEsExemptReason,
          });
          break;
        }
        case 'retencion':
          taxAmountRetention += values.taxAmount;
          break;
        case 'no_sujeto':
          baseAmountNotSubject += values.baseAmount;
          break;
        case 'no_sujeto_loc':
          baseAmountNotSubjectLoc += values.baseAmount;
          break;
        default:
          break;
      }
    } else {
      switch (key.l10nEsType) {
        case 'sujeto':
        case 'sujeto_isp':
        case 'dua':
        case 'sujeto_agricultura':
          taxAmountDeductible += values.taxAmount;
          break;
        case 'no_sujeto':
          taxAmountDeductible += values.taxAmount;
          baseAmountNotSubject += values.baseAmount;
          break;
        case 'no_sujeto_loc':
          taxAmountDeductible += values.taxAmount;
          baseAmountNotSubjectLoc += values.baseAmount;
          break;
        case 'retencion':
          taxAmountRetention += values.taxAmount;
          break;
        case 'ignore':
          continue;
        default:
          break;
      }

      if (!['retencion', 'recargo', 'ignore'].includes(key.l10nEsType ?? '')) {
        const baseAmount = sign * values.baseAmount;
        const taxInfo: SiiVatDetail = { BaseImponible: round2(baseAmount) };
        if (key.l10nEsType === 'sujeto_agricultura') {
          taxInfo.PorcentCompensacionREAGYP = key.appliedTaxAmount;
          taxInfo.ImporteCompensacionREAGYP = round2(copysign(values.taxAmount, baseAmount));
        } else if (key.appliedTaxAmount > 0.0) {
          taxInfo.TipoImpositivo = key.appliedTaxAmount;
          taxInfo.CuotaSoportada = round2(copysign(values.taxAmount, baseAmount));
        }
        if (key.l10nEsBienInversion) taxInfo.BienInversion = 'S';
        if (recargo) {
          taxInfo.CuotaRecargoEquivalencia = round2(sign * recargo.taxAmount);
          taxInfo.TipoRecargoEquivalencia = recargo.appliedTaxAmount;
        }
        (taxDetailsInfo.DetalleIVA ??= []).push(taxInfo);
      }
    }
  }

  const sujeta = (): NonNullable<SiiTaxDetailsInfo['Sujeta']> => (taxDetailsInfo.Sujeta ??= {});
  if (S2List.length && !S1List.length) sujeta().NoExenta = { TipoNoExenta: 'S2' };
  else if (!S2List.length && S1List.length) sujeta().NoExenta = { TipoNoExenta: 'S1' };
  else if (S2List.length && S1List.length) sujeta().NoExenta = { TipoNoExenta: 'S3' };

  if (S1List.length) {
    const noExenta = sujeta().NoExenta!;
    (noExenta.DesgloseIVA ??= { DetalleIVA: [] }).DetalleIVA.push(...S1List);
  }
  if (S2List.length) {
    const noExenta = sujeta().NoExenta!;
    (noExenta.DesgloseIVA ??= { DetalleIVA: [] }).DetalleIVA.push(...S2List);
  }

  const rounding = company.currency.rounding;
  if (!isCurrencyZero(baseAmountNotSubject, rounding) && isSaleDocument) {
    (taxDetailsInfo.NoSujeta ??= {}).ImportePorArticulos7_14_Otros = round2(
      sign * baseAmountNotSubject,
    );
  }
  if (!isCurrencyZero(baseAmountNotSubjectLoc, rounding) && isSaleDocument) {
    (taxDetailsInfo.NoSujeta ??= {}).ImporteTAIReglasLocalizacion = round2(
      sign * baseAmountNotSubjectLoc,
    );
  }

  if (Object.keys(taxDetailsInfo).length === 0 && isSaleDocument) {
    const types = [...documentAggregate.values()]
      .filter((values) => values.groupingKey)
      .map((values) => values.groupingKey!.l10nEsType);
    if (types.includes('no_sujeto')) {
      (taxDetailsInfo.NoSujeta ??= {}).ImportePorArticulos7_14_Otros = 0;
    }
    if (types.includes('no_sujeto_loc')) {
      (taxDetailsInfo.NoSujeta ??= {}).ImporteTAIReglasLocalizacion = 0;
    }
  }

  const taxDetails = { baseAmount: 0, taxAmount: 0, baseAmountCurrency: 0, taxAmountCurrency: 0 };
  for (const values of totalAggregate.values()) {
    if (!values.groupingKey) continue;
    taxDetails.baseAmount += values.baseAmount;
    taxDetails.taxAmount += values.taxAmount;
    taxDetails.baseAmountCurrency += values.baseAmountCurrency;
    taxDetails.taxAmountCurrency += values.taxAmountCurrency;
  }

  return {
    taxDetailsInfo,
    taxDetails,
    taxAmountDeductible,
    taxAmountRetention,
    baseAmountNotSubject,
    S1List,
    S2List,
  };
}
