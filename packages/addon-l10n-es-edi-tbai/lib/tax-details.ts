// TicketBAI tax breakdown (DesgloseIVA / DesgloseTipoOperacion values).
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:505-694.

import { floatRound } from '@odoo/pkg-currency/float-round';

/** The fields of a tax that the TicketBAI grouping key records. */
export interface TbaiTaxGroupingKey {
  readonly l10nEsType: string;
  readonly isRefund: boolean;
  readonly appliedTaxAmount: number;
  readonly l10nEsExemptReason?: string | false;
  readonly l10nEsBienInversion?: boolean;
  readonly isReverseCharge?: boolean;
  readonly taxScope?: string | null;
}

/** One aggregated tax-details entry (`values_per_grouping_key` values in Odoo). */
export interface TbaiTaxDetailsValue {
  readonly groupingKey: TbaiTaxGroupingKey | null;
  readonly baseAmount: number;
  readonly taxAmount: number;
}

/** One `DetalleIVA` node. */
export interface TbaiIvaDetail {
  TipoImpositivo: number;
  BaseImponible: number;
  CuotaRepercutida: number;
  CuotaRecargoEquivalencia?: number;
  TipoRecargoEquivalencia?: number;
}

export interface TbaiExentaDetail {
  BaseImponible: number;
  CausaExencion: string | false | undefined;
}

export interface TbaiSujeta {
  Exenta?: { DetalleExenta: TbaiExentaDetail[] };
  NoExenta?: {
    DesgloseIVA: { DetalleIVA: TbaiIvaDetail[] };
    TipoNoExenta?: 'S1' | 'S2' | 'S3';
  };
}

export interface TbaiNoSujeta {
  ImportePorArticulos7_14_Otros?: number;
  ImporteTAIReglasLocalizacion?: number;
}

/** The inner breakdown built by `_build_tax_details_info`. */
export interface TbaiTaxDetailsInfo {
  sujetaNoSujeta: { Sujeta?: TbaiSujeta; NoSujeta?: TbaiNoSujeta };
  sujeto: TbaiIvaDetail[];
  sujetoIsp: TbaiIvaDetail[];
}

/** One branch of `TipoDesglose`: the breakdown plus its S1/S2 detail lists. */
export interface TbaiDesgloseBlock {
  Sujeta?: TbaiSujeta;
  NoSujeta?: TbaiNoSujeta;
  S1: TbaiIvaDetail[];
  S2: TbaiIvaDetail[];
}

export interface TbaiInvoiceInfo {
  DesgloseFactura?: TbaiDesgloseBlock;
  DesgloseTipoOperacion?: {
    PrestacionServicios?: TbaiDesgloseBlock;
    Entrega?: TbaiDesgloseBlock;
  };
}

export interface TbaiDesgloseResult {
  invoiceInfo: TbaiInvoiceInfo;
  totalAmount: number;
  totalRetention: number;
}

const round2 = (value: number): number => floatRound(value, { precisionDigits: 2 });

/** The tax fields the TicketBAI grouping key reads. */
export interface TbaiTaxForGrouping {
  readonly amount: number;
  readonly l10nEsType: string;
  readonly l10nEsExemptReason?: string | false;
  readonly l10nEsBienInversion?: boolean;
  readonly taxScope?: string | null;
}

/**
 * `tax_details_info_grouping_function` (l10n_es_edi_tbai_document.py:576-590,
 * repeated at 635-649): one grouping key per tax data, or `null` for a base
 * line without taxes.
 */
export function tbaiTaxGroupingKey(input: {
  tax: TbaiTaxForGrouping;
  isReverseCharge: boolean;
  isRefund: boolean;
}): TbaiTaxGroupingKey {
  return {
    appliedTaxAmount: input.tax.amount,
    l10nEsType: input.tax.l10nEsType,
    l10nEsExemptReason:
      input.tax.l10nEsType === 'exento' ? (input.tax.l10nEsExemptReason ?? false) : false,
    l10nEsBienInversion: input.tax.l10nEsBienInversion,
    isReverseCharge: input.isReverseCharge,
    taxScope: input.tax.taxScope,
    isRefund: input.isRefund,
  };
}

/**
 * `_build_tax_details_info` (l10n_es_edi_tbai_document.py:505-571): groups the
 * aggregated tax values into the Sujeta/NoExenta/DesgloseIVA, Exenta and
 * NoSujeta nodes. Each value is signed by its `is_refund` grouping key and
 * rounded to 2 decimals; a `recargo` attaches to the last IVA detail; the
 * `TipoNoExenta` is S2 (ISP only), S1 (sujeto only) or S3 (both).
 */
export function buildTaxDetailsInfo(valuesList: Iterable<TbaiTaxDetailsValue>): TbaiTaxDetailsInfo {
  const sujetaNoSujeta: { Sujeta?: TbaiSujeta; NoSujeta?: TbaiNoSujeta } = {};
  const sujeto: TbaiIvaDetail[] = [];
  const sujetoIsp: TbaiIvaDetail[] = [];
  const encountered = new Set<string>();

  for (const values of valuesList) {
    const groupingKey = values.groupingKey;
    if (!groupingKey) continue;
    const l10nEsType = groupingKey.l10nEsType;
    const sign = groupingKey.isRefund ? -1 : 1;
    encountered.add(l10nEsType);

    if (l10nEsType === 'sujeto' || l10nEsType === 'sujeto_isp') {
      const taxInfo: TbaiIvaDetail = {
        TipoImpositivo: groupingKey.appliedTaxAmount,
        BaseImponible: sign * round2(values.baseAmount),
        CuotaRepercutida: sign * round2(values.taxAmount),
      };
      const noExenta = ((sujetaNoSujeta.Sujeta ??= {}).NoExenta ??= {
        DesgloseIVA: { DetalleIVA: [] },
      });
      noExenta.DesgloseIVA.DetalleIVA.push(taxInfo);
      if (l10nEsType === 'sujeto') sujeto.push(taxInfo);
      else sujetoIsp.push(taxInfo);
    } else if (l10nEsType === 'exento') {
      const exenta = ((sujetaNoSujeta.Sujeta ??= {}).Exenta ??= { DetalleExenta: [] });
      exenta.DetalleExenta.push({
        BaseImponible: sign * round2(values.baseAmount),
        CausaExencion: groupingKey.l10nEsExemptReason,
      });
    } else if (l10nEsType === 'recargo') {
      const detalleIva = sujetaNoSujeta.Sujeta?.NoExenta?.DesgloseIVA.DetalleIVA;
      if (detalleIva && detalleIva.length > 0) {
        const last = detalleIva[detalleIva.length - 1]!;
        last.CuotaRecargoEquivalencia = sign * round2(values.taxAmount);
        last.TipoRecargoEquivalencia = groupingKey.appliedTaxAmount;
      }
    } else if (l10nEsType === 'no_sujeto' || l10nEsType === 'no_sujeto_loc') {
      const noSujeta = ((sujetaNoSujeta as { NoSujeta?: TbaiNoSujeta }).NoSujeta ??= {});
      if (l10nEsType === 'no_sujeto') {
        noSujeta.ImportePorArticulos7_14_Otros ??= 0.0;
        noSujeta.ImportePorArticulos7_14_Otros += sign * round2(values.baseAmount);
      } else {
        noSujeta.ImporteTAIReglasLocalizacion ??= 0.0;
        noSujeta.ImporteTAIReglasLocalizacion += sign * round2(values.baseAmount);
      }
    }
  }

  const hasSujeto = encountered.has('sujeto');
  const hasIsp = encountered.has('sujeto_isp');
  if (hasSujeto && !hasIsp) sujetaNoSujeta.Sujeta!.NoExenta!.TipoNoExenta = 'S2';
  else if (!hasSujeto && hasIsp) sujetaNoSujeta.Sujeta!.NoExenta!.TipoNoExenta = 'S1';
  else if (hasSujeto && hasIsp) sujetaNoSujeta.Sujeta!.NoExenta!.TipoNoExenta = 'S3';

  return { sujetaNoSujeta, sujeto, sujetoIsp };
}

/**
 * The assembly and totals of `_get_importe_desglose_es_partner` /
 * `_get_importe_desglose_foreign_partner`
 * (l10n_es_edi_tbai_document.py:573-694), given the already-aggregated values
 * and the base amount of the totals aggregation.
 *
 * Gap: the Odoo `account.tax` aggregation that produces `valuesList`
 * (`_aggregate_base_lines_tax_details`, `_aggregate_base_lines_aggregated_values`)
 * is not reimplemented; `totalsBaseAmount` is the sum of the no-grouping
 * aggregation's base amounts, supplied by the caller.
 */
export function buildImporteDesglose(input: {
  valuesList: readonly TbaiTaxDetailsValue[];
  totalsBaseAmount: number;
  isRefund: boolean;
  isForeignPartner: boolean;
}): TbaiDesgloseResult {
  const invoiceInfo: TbaiInvoiceInfo = {};
  if (!input.isForeignPartner) {
    const info = buildTaxDetailsInfo(input.valuesList);
    invoiceInfo.DesgloseFactura = {
      ...info.sujetaNoSujeta,
      S1: info.sujeto,
      S2: info.sujetoIsp,
    };
  } else {
    const branches: Array<[scope: string, target: 'PrestacionServicios' | 'Entrega']> = [
      ['service', 'PrestacionServicios'],
      ['consu', 'Entrega'],
    ];
    for (const [scope, target] of branches) {
      const scoped = input.valuesList.filter(
        (values) => values.groupingKey && values.groupingKey.taxScope === scope,
      );
      if (scoped.length === 0) continue;
      const info = buildTaxDetailsInfo(scoped);
      (invoiceInfo.DesgloseTipoOperacion ??= {})[target] = {
        ...info.sujetaNoSujeta,
        S1: info.sujeto,
        S2: info.sujetoIsp,
      };
    }
  }

  let totalAmount = 0.0;
  let totalRetention = 0.0;
  for (const values of input.valuesList) {
    if (values.groupingKey && values.groupingKey.l10nEsType === 'retencion') {
      totalRetention += values.taxAmount;
    } else {
      totalAmount += values.taxAmount;
    }
  }
  totalAmount += input.totalsBaseAmount;
  if (input.isRefund) {
    totalAmount = -totalAmount;
    totalRetention = -totalRetention;
  }
  return { invoiceInfo, totalAmount, totalRetention };
}
