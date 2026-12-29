// Pure ports of the sale.order EDI wiring of Odoo 20.
// Source: odoo-old/addons/sale_edi_ubl/models/sale_order.py
//   _get_edi_builders            :9-10
//   _get_import_file_type        :12-20
//   _get_edi_decoder             :22-32
//   _create_activity_set_details :34-46
//   _get_line_vals_list          :48-61
//   _action_confirm             :63-75 (the reference decision)
//
// The ORM, the activities and the customer product reference writes stay
// with the caller.

import { SALE_ORDER_CUSTOMIZATION_ID } from './sale-order-export';

import type { RecordId } from './types';

export const SALE_EDI_BUILDER = 'sale.edi.xml.ubl_bis3' as const;

/** _get_edi_builders (:9-10): the base builders plus the sale UBL BIS3 one. */
export function getSaleEdiBuilders(baseBuilders: readonly string[]): string[] {
  return [...baseBuilders, SALE_EDI_BUILDER];
}

export type SaleImportFileType = typeof SALE_EDI_BUILDER | null;

/**
 * _get_import_file_type (:12-20): a UBL order has the Peppol order
 * customization id; null means the caller falls back on the base detection.
 */
export function classifySaleImportFileType(customizationId?: string | null): SaleImportFileType {
  return customizationId === SALE_ORDER_CUSTOMIZATION_ID ? SALE_EDI_BUILDER : null;
}

export interface EdiDecoder {
  readonly priority: number;
  readonly decoder: string;
}

export const SALE_EDI_DECODER_PRIORITY = 20;

export interface SaleEdiDecoder extends EdiDecoder {
  readonly priority: 20;
  /** Odoo binds sale.edi.xml.ubl_bis3._import_order_ubl; the port names it. */
  readonly decoder: 'sale.edi.xml.ubl_bis3._import_order_ubl';
}

/**
 * _get_edi_decoder (:22-32): the order import decoder for the sale UBL BIS3
 * file type, at priority 20; otherwise the fallback decoder.
 */
export function getSaleEdiDecoder(
  importFileType: string | null | undefined,
  fallback: EdiDecoder | null = null,
): EdiDecoder | null {
  if (importFileType === SALE_EDI_BUILDER) {
    return {
      priority: SALE_EDI_DECODER_PRIORITY,
      decoder: 'sale.edi.xml.ubl_bis3._import_order_ubl',
    };
  }
  return fallback;
}

export const ACTIVITY_TODO_XML_ID = 'mail.mail_activity_data_todo';

/** _create_activity_set_details (:39-40): the warning header plus the import body. */
export function buildActivitySetDetailsMessage(body: string): string {
  return 'Some information could not be imported:' + body;
}

export interface ActivitySetDetailsPlan {
  readonly activityTypeXmlId: typeof ACTIVITY_TODO_XML_ID;
  readonly userId: RecordId;
  readonly note: string;
}

/**
 * _create_activity_set_details (:34-46): schedule a to-do for the user with
 * the import details. The activity_schedule call is the caller's.
 */
export function getActivitySetDetailsPlan(body: string, userId: RecordId): ActivitySetDetailsPlan {
  return {
    activityTypeXmlId: ACTIVITY_TODO_XML_ID,
    userId,
    note: buildActivitySetDetailsMessage(body),
  };
}

/** One (name, quantity, price, taxes) line of the import. */
export type SaleLineValsTuple = readonly [
  name: string,
  quantity: number,
  priceUnit: number,
  taxIds: readonly RecordId[],
];

/** Odoo Command.set(ids) is (6, 0, ids). */
export type SetTaxCommand = readonly [6, 0, readonly RecordId[]];

export interface SaleLineVals {
  readonly sequence: 0;
  readonly name: string;
  readonly product_uom_qty: number;
  readonly price_unit: number;
  readonly tax_ids: readonly SetTaxCommand[];
}

/**
 * _get_line_vals_list (:48-61): sequence 0 keeps the imported lines above the
 * real order lines; the tax ids are wrapped in a set command.
 */
export function getSaleLineValsList(linesVals: readonly SaleLineValsTuple[]): SaleLineVals[] {
  return linesVals.map(([name, quantity, priceUnit, taxIds]) => ({
    sequence: 0,
    name,
    product_uom_qty: quantity,
    price_unit: priceUnit,
    tax_ids: [[6, 0, taxIds]],
  }));
}

export interface CustomerReferenceLine {
  readonly ediCustomerProductRef?: string | null;
  readonly productId?: RecordId | null;
}

/**
 * _action_confirm (:63-75): only a line with both a customer reference and a
 * product stores the reference; the plan itself is
 * planCustomerProductReference.
 */
export function shouldStoreCustomerProductReference(line: CustomerReferenceLine): boolean {
  return Boolean(line.ediCustomerProductRef) && Boolean(line.productId);
}
