// Desglose and totals of a Veri*Factu record.
import { roundFormatNumber2 } from './format';
import { SUJETO_TAX_TYPES } from './tax';
import type { TaxDetail, TaxDetails, TaxGroupingKey } from './types';

const NO_SUJETO_TYPES = ['no_sujeto', 'no_sujeto_loc'];

function groupingKeyId(key: TaxGroupingKey): string {
  return JSON.stringify([
    key.amount,
    [...key.recargoTaxes].sort(),
    key.l10nEsBienInversion ?? false,
    key.l10nEsExemptReason ?? null,
    key.l10nEsType,
    key.l10nEsApplicability ?? null,
    key.claveRegimen ?? null,
  ]);
}

function copysign(magnitude: number, signSource: number): number {
  const negative = signSource < 0 || Object.is(signSource, -0);
  return negative ? -Math.abs(magnitude) : Math.abs(magnitude);
}

export interface MonetaryVals {
  cancellation: boolean;
  /** -1 for a refund, 1 otherwise (account_move.py:213). */
  sign: number;
  l10nEsApplicability: string;
  taxDetails: TaxDetails;
  sujetoTaxTypes?: readonly string[];
}

export interface DetalleDesglose {
  Impuesto: string;
  ClaveRegimen?: string | null;
  CalificacionOperacion?: string | null;
  OperacionExenta?: string | null;
  TipoImpositivo?: string | null;
  BaseImponibleOimporteNoSujeto?: string | null;
  CuotaRepercutida?: string | null;
  TipoRecargoEquivalencia?: string | null;
  CuotaRecargoEquivalencia?: string | null;
}

export interface MonetaryRenderVals {
  Macrodato?: 'S' | null;
  Desglose?: { DetalleDesglose: DetalleDesglose[] };
  CuotaTotal?: string | null;
  ImporteTotal?: string | null;
}

/**
 * `_render_vals_monetary_amounts` (verifactu_document.py:752-871): one DetalleDesglose per
 * aggregated tax grouping key (rate + ClaveRegimen + surcharge), the exemption and
 * no-subject rules, recargo pairing per record and the document totals with no-subject
 * amounts excluded. A cancellation renders nothing.
 */
export function renderMonetaryAmounts(vals: MonetaryVals): MonetaryRenderVals {
  if (vals.cancellation) return {};

  const sign = vals.sign;
  const sujetoTaxTypes = vals.sujetoTaxTypes ?? SUJETO_TAX_TYPES;

  // dict (main tax detail -> recargo tax detail); only a single pair exists per line.
  // Odoo keys the dict by the frozendict grouping key, so equal keys collapse: compare by value.
  const recargoDetailByMain = new Map<string, TaxDetail | null>();
  for (const recordDetails of vals.taxDetails.detailsPerRecord) {
    let mainDetail: TaxDetail | null = null;
    let recargoDetail: TaxDetail | null = null;
    for (const detail of recordDetails) {
      if (detail.key.recargoTaxes.length > 0) mainDetail = detail;
      if (detail.key.l10nEsType === 'recargo') recargoDetail = detail;
      if (mainDetail && recargoDetail) break;
    }
    if (mainDetail) recargoDetailByMain.set(groupingKeyId(mainDetail.key), recargoDetail);
  }

  const detalles: DetalleDesglose[] = [];
  for (const detail of vals.taxDetails.details) {
    const key = detail.key;
    const taxType = key.l10nEsType;
    // Recargo taxes are handled together with their main tax below.
    if (taxType === 'recargo') continue;

    const exemptReason = key.l10nEsExemptReason;
    const baseAmount = sign * detail.baseAmount;
    let taxPercentage: number | null = key.amount;
    let taxAmount: number | null = copysign(detail.taxAmount, baseAmount);
    let calificacionOperacion: string | null = null;
    let recargoPercentage: number | null = null;
    let recargoAmount: number | null = null;

    if (sujetoTaxTypes.includes(taxType)) {
      calificacionOperacion = taxType === 'sujeto_isp' ? 'S2' : 'S1';
      if (key.recargoTaxes.length > 0) {
        const recargoDetail = recargoDetailByMain.get(groupingKeyId(key));
        if (!recargoDetail) {
          throw new Error('A main tax with recargo taxes has no recargo tax detail on its line');
        }
        recargoPercentage = recargoDetail.key.amount;
        recargoAmount = copysign(recargoDetail.taxAmount, baseAmount);
      }
    } else if (NO_SUJETO_TYPES.includes(taxType)) {
      calificacionOperacion = taxType === 'no_sujeto_loc' ? 'N2' : 'N1';
    } else {
      // tax_type == 'exento': [1238] an exempt operation reports none of the
      // TipoImpositivo, CuotaRepercutida, TipoRecargoEquivalencia and
      // CuotaRecargoEquivalencia fields.
      taxPercentage = null;
      taxAmount = null;
      recargoPercentage = null;
      recargoAmount = null;
    }

    // [1198] S2 requires TipoImpositivo and CuotaRepercutida with value 0.
    // [1237] N1/N2 on IVA may not report those fields.
    if (
      (calificacionOperacion === 'N1' || calificacionOperacion === 'N2') &&
      vals.l10nEsApplicability === '01'
    ) {
      taxPercentage = null;
      taxAmount = null;
    }

    detalles.push({
      Impuesto: vals.l10nEsApplicability,
      ClaveRegimen: key.claveRegimen,
      CalificacionOperacion: calificacionOperacion,
      OperacionExenta: exemptReason,
      TipoImpositivo: roundFormatNumber2(taxPercentage),
      BaseImponibleOimporteNoSujeto: roundFormatNumber2(baseAmount),
      CuotaRepercutida: roundFormatNumber2(taxAmount),
      TipoRecargoEquivalencia: roundFormatNumber2(recargoPercentage),
      CuotaRecargoEquivalencia: roundFormatNumber2(recargoAmount),
    });
  }

  let totalAmount = sign * (vals.taxDetails.baseAmount + vals.taxDetails.taxAmount);
  let totalTaxAmount = sign * vals.taxDetails.taxAmount;
  const noSujetoTaxAmount =
    sign *
    vals.taxDetails.details
      .filter((detail) => NO_SUJETO_TYPES.includes(detail.key.l10nEsType))
      .reduce((sum, detail) => sum + detail.taxAmount, 0);
  totalAmount -= noSujetoTaxAmount;
  totalTaxAmount -= noSujetoTaxAmount;

  return {
    Macrodato: Math.abs(totalAmount) >= 100000000 ? 'S' : null,
    Desglose: { DetalleDesglose: detalles },
    CuotaTotal: roundFormatNumber2(totalTaxAmount),
    ImporteTotal: roundFormatNumber2(totalAmount),
  };
}
