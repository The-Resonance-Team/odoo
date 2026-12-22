/**
 * SII invoice payload builder.
 *
 * Port of `_l10n_es_edi_get_invoices_info` (l10n_es_edi_sii/models/account_move.py:473-650).
 * It produces the `Cuerpo` entries sent to the SII web service; the XML
 * serialization done by zeep is out of scope.
 */
import { roundCurrency } from '@odoo/pkg-currency';

import { formatSiiDate, sameSiiDay, siiDateParts, siiPeriod } from './dates';
import { isRefund, isSaleDocument } from './move';
import { isForeignPartner, partnerInfo, stripSpanishVat, type SiiPartnerInfo } from './partner';
import { regimeCodeAeat } from './regime';
import { flattenTaxes, invoiceTaxDetailsInfo } from './taxes';

import type { SiiTaxDetailsInfo, SiiTaxDetailsResult } from './tax-details-types';
import type { SiiInvoice, SiiInvoiceLine, SiiTaxOrGroup } from './types';

export interface SiiIdFactura {
  IDEmisorFactura: SiiPartnerInfo & { NombreRazon?: string };
  NumSerieFacturaEmisor: string;
  FechaExpedicionFacturaEmisor: string;
}

export interface SiiContraparte extends SiiPartnerInfo {
  NombreRazon: string;
}

/** The `FacturaExpedida`/`FacturaRecibida` node; every key is conditional like Odoo's. */
export interface SiiInvoiceNode {
  FechaOperacion?: string;
  DescripcionOperacion?: string;
  Contraparte?: SiiContraparte;
  ClaveRegimenEspecialOTrascendencia?: string;
  ClaveRegimenEspecialOTrascendenciaAdicional1?: string;
  FechaRegContable?: string;
  TipoFactura?: string;
  TipoRectificativa?: 'I';
  TipoDesglose?: {
    DesgloseFactura?: SiiTaxDetailsInfo;
    DesgloseTipoOperacion?: {
      PrestacionServicios?: SiiTaxDetailsInfo;
      Entrega?: SiiTaxDetailsInfo;
    };
  };
  DesgloseFactura?: {
    InversionSujetoPasivo?: SiiTaxDetailsInfo;
    DesgloseIVA?: SiiTaxDetailsInfo;
  };
  ImporteTotal?: number;
  CuotaDeducible?: number;
  DatosInmueble?: {
    DetalleInmueble: { SituacionInmueble: string; ReferenciaCatastral: string };
  };
}

export interface SiiInvoiceInfo {
  PeriodoLiquidacion: { Ejercicio: string; Periodo: string };
  IDFactura: SiiIdFactura;
  FacturaExpedida?: SiiInvoiceNode;
  FacturaRecibida?: SiiInvoiceNode;
}

const round2 = (value: number): number => roundCurrency(value, 0.01);

const isNotEmpty = (node: SiiTaxDetailsInfo): boolean => Object.keys(node).length > 0;

/** `any(t.<field> ... for t in line.tax_ids)`: Odoo reads the direct taxes, not the flattened ones. */
const hasDirectTax = (line: SiiInvoiceLine, predicate: (tax: SiiTaxOrGroup) => boolean): boolean =>
  line.taxes.some(predicate);

const taxDetailsFor = (
  invoice: SiiInvoice,
  filter?: (line: SiiInvoiceLine) => boolean,
): SiiTaxDetailsResult =>
  invoiceTaxDetailsInfo({
    lines: invoice.lines,
    company: {
      currency: invoice.company.currency,
      taxCalculationRoundingMethod: invoice.company.taxCalculationRoundingMethod,
    },
    isSaleDocument: isSaleDocument(invoice.moveType),
    isRefund: isRefund(invoice.moveType),
    filterInvoiceLine: filter,
  });

/**
 * `_l10n_es_edi_get_invoices_info` for one invoice. The registration date is
 * Odoo's stored `l10n_es_registration_date`, defaulting to `today` (Odoo
 * writes `context_today` back on the move; this port does not mutate input).
 */
export function invoiceInfo(invoice: SiiInvoice): SiiInvoiceInfo {
  const isSale = isSaleDocument(invoice.moveType);
  const refund = isRefund(invoice.moveType);
  const isSimplified = ['F2', 'R5'].includes(invoice.l10nEsInvoiceType);
  const comPartner = invoice.commercialPartner;
  const company = invoice.company;
  const registrationDate = invoice.l10nEsRegistrationDate ?? invoice.today ?? invoice.date;
  const sign = refund ? -1 : 1;
  const isDua = invoice.lines.some((line) =>
    flattenTaxes(line.taxes).some((tax) => tax.l10nEsType === 'dua'),
  );
  const hasIgnoreTax = invoice.lines.some((line) =>
    flattenTaxes(line.taxes).some((tax) => tax.l10nEsType === 'ignore'),
  );

  const info: SiiInvoiceInfo = {
    PeriodoLiquidacion: {
      Ejercicio: String(siiDateParts(invoice.date).year),
      Periodo: siiPeriod(invoice.date, company.returnPeriodicity),
    },
    IDFactura: {
      IDEmisorFactura: {},
      NumSerieFacturaEmisor: '',
      FechaExpedicionFacturaEmisor: formatSiiDate(invoice.invoiceDate),
    },
  };

  let node: SiiInvoiceNode;
  if (isSale) {
    node = info.FacturaExpedida = {};
  } else {
    node = info.FacturaRecibida = {};
  }

  let partner: SiiPartnerInfo = partnerInfo(comPartner, {
    europeanCountryCodes: invoice.europeanCountryCodes,
  });

  if (invoice.deliveryDate && !sameSiiDay(invoice.deliveryDate, invoice.invoiceDate)) {
    node.FechaOperacion = formatSiiDate(invoice.deliveryDate);
  }

  node.DescripcionOperacion = invoice.invoiceOrigin
    ? invoice.invoiceOrigin.slice(0, 500)
    : 'manual';

  const regimeCode = regimeCodeAeat(invoice.l10nEsRegimeCode) ?? '01';
  const regimeCodeAdditional = regimeCodeAeat(invoice.l10nEsRegimeCodeAdditional);

  if (isSale) {
    info.IDFactura.IDEmisorFactura = { NIF: stripSpanishVat(company.vat) ?? '' };
    info.IDFactura.NumSerieFacturaEmisor = invoice.name.slice(0, 60);

    if (!isSimplified)
      node.Contraparte = { ...partner, NombreRazon: comPartner.name.slice(0, 120) };

    node.ClaveRegimenEspecialOTrascendencia = regimeCode;
    if (regimeCodeAdditional) {
      node.ClaveRegimenEspecialOTrascendenciaAdicional1 = regimeCodeAdditional;
    }
  } else {
    if (isDua)
      partner = partnerInfo(company.partner, {
        europeanCountryCodes: invoice.europeanCountryCodes,
      });

    info.IDFactura.IDEmisorFactura = { ...partner, NombreRazon: comPartner.name.slice(0, 120) };
    info.IDFactura.NumSerieFacturaEmisor = (invoice.ref ?? '').slice(0, 60);

    if (!isSimplified)
      node.Contraparte = { ...partner, NombreRazon: comPartner.name.slice(0, 120) };

    node.FechaRegContable = formatSiiDate(registrationDate);
    node.ClaveRegimenEspecialOTrascendencia = regimeCode;
  }

  node.TipoFactura = invoice.l10nEsInvoiceType;
  if (refund) node.TipoRectificativa = 'I';

  if (isSale) {
    // `_l10n_es_is_foreign` also treats an ESN/N VAT as foreign; it decides the
    // service/goods split for customer invoices with a non-Spanish customer.
    const isForeign = isForeignPartner(comPartner);
    if (!isForeign || isSimplified) {
      const vals = taxDetailsFor(invoice);
      node.TipoDesglose = { DesgloseFactura: vals.taxDetailsInfo };
      const totalAmount =
        vals.taxDetails.baseAmount + vals.taxDetails.taxAmount - vals.taxAmountRetention;
      node.ImporteTotal = round2(sign * totalAmount);

      if (invoice.realEstate) {
        node.DatosInmueble = {
          DetalleInmueble: {
            SituacionInmueble: invoice.realEstate.location,
            ReferenciaCatastral: invoice.realEstate.cadastralReference,
          },
        };
      }
    } else {
      const service = taxDetailsFor(invoice, (line) =>
        hasDirectTax(line, (tax) => tax.taxScope === 'service'),
      );
      const consu = taxDetailsFor(invoice, (line) =>
        hasDirectTax(line, (tax) => tax.taxScope === 'consu'),
      );
      node.TipoDesglose = { DesgloseTipoOperacion: {} };
      const desglose = node.TipoDesglose.DesgloseTipoOperacion!;
      if (isNotEmpty(service.taxDetailsInfo)) desglose.PrestacionServicios = service.taxDetailsInfo;
      if (isNotEmpty(consu.taxDetailsInfo)) desglose.Entrega = consu.taxDetailsInfo;

      const serviceTotal =
        service.taxDetails.baseAmount + service.taxDetails.taxAmount - service.taxAmountRetention;
      const consuTotal =
        consu.taxDetails.baseAmount + consu.taxDetails.taxAmount - consu.taxAmountRetention;
      node.ImporteTotal = round2(sign * (serviceTotal + consuTotal));
    }
  } else {
    const isp = taxDetailsFor(invoice, (line) =>
      hasDirectTax(line, (tax) => tax.l10nEsType === 'sujeto_isp'),
    );
    const other = taxDetailsFor(
      invoice,
      (line) => !hasDirectTax(line, (tax) => tax.l10nEsType === 'sujeto_isp'),
    );

    node.DesgloseFactura = {};
    if (isNotEmpty(isp.taxDetailsInfo))
      node.DesgloseFactura.InversionSujetoPasivo = isp.taxDetailsInfo;
    if (isNotEmpty(other.taxDetailsInfo)) node.DesgloseFactura.DesgloseIVA = other.taxDetailsInfo;

    if (isDua || hasIgnoreTax) {
      const ispTotal = isp.taxDetails.baseAmount + isp.taxDetails.taxAmount;
      const otherTotal = other.taxDetails.baseAmount + other.taxDetails.taxAmount;
      node.ImporteTotal = round2(sign * (ispTotal + otherTotal));
    } else {
      const retentionIsp = sign * isp.taxAmountRetention;
      const retentionOther = sign * other.taxAmountRetention;
      node.ImporteTotal = round2(-invoice.amountTotalSigned - retentionIsp - retentionOther);
    }

    const totalDeductible = isp.taxAmountDeductible + other.taxAmountDeductible;
    node.CuotaDeducible = round2(sign * totalDeductible);
  }

  return info;
}

/** `_l10n_es_edi_get_invoices_info` over a recordset: one entry per invoice. */
export function invoicesInfo(invoices: readonly SiiInvoice[]): SiiInvoiceInfo[] {
  return invoices.map(invoiceInfo);
}
