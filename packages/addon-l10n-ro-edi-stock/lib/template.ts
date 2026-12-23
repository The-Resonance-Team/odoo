// eTransport XML payload values of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_get_template_data  :830-935
//   _l10n_ro_edi_stock_get_gross_weight   :956-960
//   _l10n_ro_edi_stock_get_cod            :949-954 (in partners.ts)
// and data/template_etransport.xml for the keys the QWeb template reads.
//
// This maps records to the template dictionary; QWeb rendering itself is not
// ported. The UNECE unit code comes from addon-uom's _get_unece_code, which
// this package does not own, so the caller supplies the resolved code.

import { floatRound } from '@odoo/pkg-currency/float-round';

import {
  getCod,
  getCommercialPartner,
  getCountryCode,
  getRoutePartner,
  getStateCode,
  hasVat,
  type PartnerRef,
  type RouteMoveRef,
  type WarehousePickingTypeRef,
} from './partners';

export interface TemplateProductRef {
  readonly name: string;
  readonly standardPrice: number;
  readonly intrastatCode?: string | false | null;
}

export interface TemplateMoveLineRef {
  readonly resultPackage?: { readonly shippingWeight: number } | false | null;
}

export interface TemplateMoveRef extends RouteMoveRef {
  readonly product: TemplateProductRef;
  /** stock.move.product_qty */
  readonly productQty: number;
  /** move.uom_id._get_unece_code() */
  readonly uneceCode: string;
  /** stock.move.weight */
  readonly weight: number;
  readonly moveLines: readonly TemplateMoveLineRef[];
}

export interface TemplateInput {
  readonly sendType: string;
  readonly partner: PartnerRef;
  readonly transportPartner: PartnerRef;
  readonly company: PartnerRef;
  /** Odoo datetime; its date part is the transport date. */
  readonly scheduledDate: string;
  readonly name: string;
  readonly operationType?: string | false | null;
  readonly operationScope?: string | false | null;
  readonly moves: readonly TemplateMoveRef[];
  readonly vehicleNumber: string;
  readonly trailer1Number?: string | false | null;
  readonly trailer2Number?: string | false | null;
  readonly startLocType?: string | false | null;
  readonly endLocType?: string | false | null;
  readonly remarks?: string | false | null;
  readonly pickingType: WarehousePickingTypeRef;
  readonly startBcp?: string | false | null;
  readonly endBcp?: string | false | null;
  readonly startCustomsOffice?: string | false | null;
  readonly endCustomsOffice?: string | false | null;
  readonly documentUit?: string | false | null;
}

export interface EtransportGoodsLine {
  readonly codScopOperatiune: string | false;
  readonly codTarifar: string;
  readonly denumireMarfa: string;
  readonly cantitate: number;
  readonly codUnitateMasura: string;
  readonly greutateNeta: number;
  readonly greutateBruta: number;
  readonly valoareLeiFaraTva: number;
}

export interface EtransportPartnerData {
  readonly codTara: string | false;
  readonly denumire: string;
  readonly cod: string | null;
}

export interface EtransportTransportData {
  readonly nrVehicul: string;
  readonly nrRemorca1: string | null;
  readonly nrRemorca2: string | null;
  readonly codTaraOrgTransport: string | false;
  readonly codOrgTransport: string;
  readonly denumireOrgTransport: string;
  readonly dataTransport: string;
}

export interface EtransportLocationAddress {
  readonly codJudet: string;
  readonly denumireLocalitate: string | false;
  readonly denumireStrada: string | false;
  readonly codPostal: string | false;
  readonly alteInfo: string | false;
}

export interface EtransportLocationData {
  readonly location_type: string | false;
  readonly locatie?: EtransportLocationAddress;
  readonly codPtf?: string | false;
  readonly codBirouVamal?: string | false;
}

export interface EtransportDocumentData {
  readonly tipDocument: '30';
  readonly dataDocument: string;
  readonly numarDocument: string;
  readonly observatii: string | false;
}

export interface EtransportNotificare {
  readonly uit?: string | false | null;
  readonly codTipOperatiune: string | false;
  readonly bunuriTransportate: EtransportGoodsLine[];
  readonly partenerComercial: EtransportPartnerData;
  readonly dateTransport: EtransportTransportData;
  readonly locStartTraseuRutier: EtransportLocationData;
  readonly locFinalTraseuRutier: EtransportLocationData;
  readonly documenteTransport: EtransportDocumentData;
}

export interface EtransportTemplateData {
  readonly send_type: string;
  readonly codDeclarant: string;
  readonly refDeclarant: string;
  readonly notificare: EtransportNotificare;
}

export interface EtransportTemplateValues {
  readonly data: EtransportTemplateData;
}

/**
 * _l10n_ro_edi_stock_get_gross_weight (stock_picking.py:956-960): the move
 * weight plus the shipping weight of every result package on its lines.
 */
export function getGrossWeight(move: {
  readonly weight: number;
  readonly moveLines: readonly TemplateMoveLineRef[];
}): number {
  return move.moveLines.reduce(
    (total, line) => total + (line.resultPackage ? line.resultPackage.shippingWeight : 0),
    move.weight,
  );
}

function codOf(partner: PartnerRef): string {
  if (!partner.vat) {
    throw new Error(`Partner ${partner.name} has no VAT.`);
  }
  return getCod(partner.vat);
}

function locationValues(input: TemplateInput, location: 'start' | 'end'): EtransportLocationData {
  const locationType = location === 'start' ? input.startLocType : input.endLocType;
  if (locationType === 'location') {
    const partner = getRoutePartner({
      pickingType: input.pickingType,
      location,
      partner: input.partner,
      moves: input.moves,
    });
    if (!partner.stateCode) {
      throw new Error(`Partner ${partner.name} has no state.`);
    }
    return {
      location_type: locationType,
      locatie: {
        codJudet: getStateCode(partner.stateCode),
        denumireLocalitate: partner.city || false,
        denumireStrada: partner.street || false,
        codPostal: partner.zip || false,
        alteInfo: partner.street2 || false,
      },
    };
  }
  if (locationType === 'bcp') {
    return {
      location_type: locationType,
      codPtf: location === 'start' ? input.startBcp || false : input.endBcp || false,
    };
  }
  if (locationType === 'customs') {
    return {
      location_type: locationType,
      codBirouVamal:
        location === 'start' ? input.startCustomsOffice || false : input.endCustomsOffice || false,
    };
  }
  return { location_type: locationType || false };
}

/**
 * _l10n_ro_edi_stock_get_template_data (stock_picking.py:830-935): the
 * values the QWeb template reads, wrapped in {data: ...} exactly as Odoo
 * passes them to _render.
 *
 * The goods lines follow Odoo's move loop: quantity, net weight, gross weight
 * and standard price are float_round'ed to 2 digits, and the tariff code falls
 * back to 00000000 both when account_intrastat is absent and when the product
 * has no code. Empty char values stay false like Odoo's False, so a renderer
 * omits the attribute.
 */
export function getTemplateData(input: TemplateInput): EtransportTemplateValues {
  const date = input.scheduledDate.slice(0, 10);
  const commercialPartner = getCommercialPartner({
    pickingTypeCode: input.pickingType.code,
    partner: input.partner,
    moves: input.moves,
  });

  let commercialPartnerCode: string | null = null;
  if (hasVat(commercialPartner)) {
    commercialPartnerCode = codOf(commercialPartner);
  } else if (input.operationType === '30') {
    commercialPartnerCode = 'PF';
  }

  const notificare: EtransportNotificare = {
    codTipOperatiune: input.operationType || false,
    bunuriTransportate: input.moves.map((move) => ({
      codScopOperatiune: input.operationScope || false,
      codTarifar: move.product.intrastatCode || '00000000',
      denumireMarfa: move.product.name,
      cantitate: floatRound(move.productQty, { precisionDigits: 2 }),
      codUnitateMasura: move.uneceCode,
      greutateNeta: floatRound(move.weight, { precisionDigits: 2 }),
      greutateBruta: floatRound(getGrossWeight(move), { precisionDigits: 2 }),
      valoareLeiFaraTva: floatRound(move.product.standardPrice, { precisionDigits: 2 }),
    })),
    partenerComercial: {
      codTara: getCountryCode(commercialPartner.countryCode),
      denumire: commercialPartner.name,
      cod: commercialPartnerCode,
    },
    dateTransport: {
      nrVehicul: input.vehicleNumber.toUpperCase(),
      nrRemorca1: input.trailer1Number ? input.trailer1Number.toUpperCase() : null,
      nrRemorca2: input.trailer2Number ? input.trailer2Number.toUpperCase() : null,
      codTaraOrgTransport: getCountryCode(input.transportPartner.countryCode),
      codOrgTransport: codOf(input.transportPartner),
      denumireOrgTransport: input.transportPartner.name,
      dataTransport: date,
    },
    locStartTraseuRutier: locationValues(input, 'start'),
    locFinalTraseuRutier: locationValues(input, 'end'),
    documenteTransport: {
      tipDocument: '30',
      dataDocument: date,
      numarDocument: input.name,
      observatii: input.remarks || false,
    },
    ...(input.sendType === 'amend' ? { uit: input.documentUit || false } : {}),
  };

  return {
    data: {
      send_type: input.sendType,
      codDeclarant: codOf(input.company),
      refDeclarant: input.name,
      notificare,
    },
  };
}
