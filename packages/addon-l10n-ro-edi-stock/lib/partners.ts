// Partner values of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_get_cod :949-954
//   _eu_country_vat usage     :244-246, :866-867, :874-875
//   partner selection        :530-545 (validation), :902-914 (template)
//   STATE_CODES lookup       :917 (template)
//
// Recordsets are plain values here: a relation the caller has not loaded is
// simply absent.

import { EU_COUNTRY_VAT } from './constants';
import { STATE_CODES } from './static-data';

export interface PartnerRef {
  readonly name: string;
  readonly vat?: string | false | null;
  readonly countryCode?: string | false | null;
  readonly stateCode?: string | false | null;
  readonly city?: string | false | null;
  readonly street?: string | false | null;
  readonly street2?: string | false | null;
  readonly zip?: string | false | null;
  readonly isCompany?: boolean;
  /** res.partner.commercial_partner_id, when it is not the partner itself. */
  readonly commercialPartner?: PartnerRef;
}

/**
 * res.partner.has_vat (odoo/addons/base/models/res_partner.py:942-946): a VAT
 * set to a real value, not a placeholder ('/', 'na', 'NA') and not empty.
 */
export function hasVat(partner: PartnerRef): boolean {
  const vat = partner.vat;
  return Boolean(vat && vat !== '/' && vat !== 'na' && vat !== 'NA');
}

/**
 * _l10n_ro_edi_stock_get_cod (stock_picking.py:949-954): upper-case the VAT
 * and remove every RO prefix. Odoo raises on a missing VAT; the input is a
 * string here.
 */
export function getCod(vat: string): string {
  return vat.toUpperCase().replaceAll('RO', '');
}

/**
 * _eu_country_vat lookup (stock_picking.py:244-246): the ISO country code,
 * with Greece mapped to its EU VAT prefix EL. Odoo passes False through when
 * the partner has no country.
 */
export function getCountryCode(countryCode?: string | false | null): string | false {
  if (!countryCode) {
    return false;
  }
  return EU_COUNTRY_VAT[countryCode] ?? countryCode;
}

/**
 * STATE_CODES lookup (stock_picking.py:917): Odoo indexes the dict, so an
 * unknown county code raises KeyError; the port throws an Error with the code.
 */
export function getStateCode(stateCode: string): string {
  const code = STATE_CODES[stateCode];
  if (code === undefined) {
    throw new Error(`KeyError: '${stateCode}'`);
  }
  return code;
}

/** res.partner.commercial_partner_id: the partner itself unless the caller loaded a parent. */
export function commercialPartnerOf(partner: PartnerRef): PartnerRef {
  return partner.commercialPartner ?? partner;
}

export interface WarehousePickingTypeRef {
  readonly code: string;
  readonly warehousePartner: PartnerRef;
}

export interface RouteMoveRef {
  /** purchase_line_id.order_id.partner_id */
  readonly vendor: PartnerRef;
  /** stock.move.partner_id */
  readonly partner: PartnerRef;
}

export interface RoutePartnerInput {
  readonly pickingType: WarehousePickingTypeRef;
  readonly location: 'start' | 'end';
  readonly partner: PartnerRef;
  readonly moves: readonly RouteMoveRef[];
}

/**
 * The partner of one route side (stock_picking.py:530-545 and :902-914):
 * outgoing starts at the warehouse and ends at the picking partner, incoming
 * is the reverse, and a dropship starts at the purchase vendor and ends at the
 * move's partner. Odoo raises IndexError/AttributeError on missing dropship
 * data and leaves the partner unbound for an unknown picking type; the port
 * throws instead.
 */
export function getRoutePartner(input: RoutePartnerInput): PartnerRef {
  switch (input.pickingType.code) {
    case 'outgoing':
      return input.location === 'start' ? input.pickingType.warehousePartner : input.partner;
    case 'incoming':
      return input.location === 'end' ? input.pickingType.warehousePartner : input.partner;
    case 'dropship': {
      const firstMove = input.moves[0];
      if (!firstMove) {
        throw new Error('A dropship picking needs at least one stock move.');
      }
      return input.location === 'start' ? firstMove.vendor : firstMove.partner;
    }
    default:
      throw new Error(`Invalid picking type ${input.pickingType.code}`);
  }
}

export interface CommercialPartnerInput {
  readonly pickingTypeCode: string;
  readonly partner: PartnerRef;
  readonly moves: readonly RouteMoveRef[];
}

/**
 * The commercial partner used by the eTransport XML (stock_picking.py:835-841):
 * the picking partner, except for a dropship where it is the purchase vendor,
 * then its commercial_partner_id.
 */
export function getCommercialPartner(input: CommercialPartnerInput): PartnerRef {
  if (input.pickingTypeCode !== 'dropship') {
    return commercialPartnerOf(input.partner);
  }
  const firstMove = input.moves[0];
  if (!firstMove) {
    throw new Error('A dropship picking needs at least one stock move.');
  }
  return commercialPartnerOf(firstMove.vendor);
}
