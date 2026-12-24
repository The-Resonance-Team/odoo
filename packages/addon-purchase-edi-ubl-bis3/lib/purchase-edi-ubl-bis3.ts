// Pure decisions ported from Odoo 20 purchase_edi_ubl_bis3 (models/).
// XML building, ORM lookups, tax computation and file I/O stay with the caller.

export const PURCHASE_BIS3_CUSTOMIZATION_ID =
  'urn:fdc:peppol.eu:poacc:trns:order:3';
export const PURCHASE_BIS3_PROFILE_ID =
  'urn:fdc:peppol.eu:poacc:bis:ordering:3';
export const PURCHASE_BIS3_ORDER_TYPE_CODE = '105';
export const PURCHASE_BIS3_DOCUMENT_TYPE = 'order';
export const PURCHASE_BIS3_IMPORT_FILE_TYPE = 'purchase.edi.xml.ubl_bis3';
export const PURCHASE_BIS3_IMPORT_PRIORITY = 20;
export const PURCHASE_BIS3_USE_COMPANY_CURRENCY = false;
export const PURCHASE_BIS3_FIXED_TAXES_AS_ALLOWANCE_CHARGES = true;
export const PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX =
  'Some information could not be imported:';

export type PurchaseOrderLineTuple = readonly [
  name: string,
  quantity: number,
  priceUnit: number,
  taxIds: readonly unknown[],
];

export type PurchaseOrderLineVal = {
  sequence: number;
  name: string;
  productQty: number;
  priceUnit: number;
  taxIds: readonly unknown[];
};

export type PurchaseOrderProductRef = {
  id: number | string;
  defaultCode?: string | null;
};

export type SupplierInfoRef = {
  productCode?: string | null;
  productName?: string | null;
};

export type DeliveryAddressRef = {
  id: number | string;
  type?: string | null;
};

export function isPurchaseBis3CustomizationId(
  customizationId: string | null | undefined,
): boolean {
  return customizationId === PURCHASE_BIS3_CUSTOMIZATION_ID;
}

// purchase_order._get_import_file_type: a BIS Ordering 3 CustomizationID selects
// this decoder; otherwise the caller falls back to super.
export function getPurchaseOrderImportFileType(
  customizationId: string | null | undefined,
): string | null {
  return isPurchaseBis3CustomizationId(customizationId)
    ? PURCHASE_BIS3_IMPORT_FILE_TYPE
    : null;
}

// purchase_order._get_edi_decoder: priority 20 for the BIS3 purchase import.
export function getPurchaseOrderImportDecoder(fileType: string): {
  priority: number;
  decoder: string;
} | null {
  if (fileType !== PURCHASE_BIS3_IMPORT_FILE_TYPE) {
    return null;
  }
  return { priority: PURCHASE_BIS3_IMPORT_PRIORITY, decoder: PURCHASE_BIS3_IMPORT_FILE_TYPE };
}

// purchase_order._create_activity_set_details: the warning prefix plus the body.
export function formatPurchaseOrderImportActivity(body: string): string {
  return PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX + body;
}

// purchase_order._get_line_vals_list: allowance/charge tuples become sequence-0
// lines; tax ids are kept as plain values (Odoo wraps them in Command.set).
export function getPurchaseOrderLineValsList(
  lines: readonly PurchaseOrderLineTuple[],
): PurchaseOrderLineVal[] {
  return lines.map(([name, quantity, priceUnit, taxIds]) => ({
    sequence: 0,
    name,
    productQty: quantity,
    priceUnit,
    taxIds,
  }));
}

// account_move._check_move_for_group_ungroup_lines_by_tax: block when any line
// is linked to a purchase order.
export function shouldBlockInvoiceLineGroupUngroup(
  lines: readonly { purchaseOrderId?: unknown }[],
): boolean {
  return lines.some((line) => line.purchaseOrderId != null && line.purchaseOrderId !== false);
}

// purchase_edi_xml_ubl_bis3._ubl_add_line_item_identification_nodes: buyer id
// prefers the product default code, then falls back to the product id.
export function getPurchaseOrderBuyerItemId(product: PurchaseOrderProductRef): string | number {
  return product.defaultCode || product.id;
}

// Seller identification uses the supplier product code, or null when absent.
export function getPurchaseOrderSellerItemId(
  supplierInfo: SupplierInfoRef | null | undefined,
): string | null {
  return supplierInfo?.productCode || null;
}

// _ubl_add_line_item_name_description_nodes: supplier product_name wins over the
// base product name when present.
export function getPurchaseOrderLineItemName(
  fallbackName: string,
  supplierInfo: SupplierInfoRef | null | undefined,
): string {
  return supplierInfo?.productName || fallbackName;
}

// _add_purchase_order_config_vals: dest_address_id wins, else the first delivery
// child of the commercial customer, else the commercial customer itself.
export function getPurchaseOrderDeliveryPartnerId<
  T extends DeliveryAddressRef,
>(input: {
  destAddressId?: number | string | null;
  customerId: number | string;
  customerChildren: readonly T[];
}): number | string {
  if (input.destAddressId != null) {
    return input.destAddressId;
  }
  const deliveryChild = input.customerChildren.find((child) => child.type === 'delivery');
  return deliveryChild ? deliveryChild.id : input.customerId;
}

// _retrieve_line_vals: the UBL quantity field maps to purchase line product_qty.
export function normalizePurchaseOrderImportLine<
  T extends {
    quantity?: number;
    deferredStartDate?: unknown;
    deferredEndDate?: unknown;
    [key: string]: unknown;
  },
>(line: T): Omit<T, 'quantity' | 'deferredStartDate' | 'deferredEndDate'> & {
  productQty?: number;
} {
  const { quantity, deferredStartDate: _start, deferredEndDate: _end, ...rest } = line;
  return {
    ...(rest as Omit<T, 'quantity' | 'deferredStartDate' | 'deferredEndDate'>),
    ...(quantity !== undefined ? { productQty: quantity } : {}),
  };
}

export type PurchaseOrderHeaderInput = {
  orderName: string;
  issueDate: string;
  note?: string | null;
  currencyCode: string;
  partnerRef?: string | null;
};

// _add_purchase_order_header_nodes: the constant BIS3 order header values.
export function getPurchaseOrderHeaderValues(input: PurchaseOrderHeaderInput): {
  customizationId: string;
  profileId: string;
  id: string;
  issueDate: string;
  orderTypeCode: string;
  note: string | null;
  documentCurrencyCode: string;
  quotationDocumentReferenceId: string | null;
} {
  return {
    customizationId: PURCHASE_BIS3_CUSTOMIZATION_ID,
    profileId: PURCHASE_BIS3_PROFILE_ID,
    id: input.orderName,
    issueDate: input.issueDate,
    orderTypeCode: PURCHASE_BIS3_ORDER_TYPE_CODE,
    note: input.note || null,
    documentCurrencyCode: input.currencyCode,
    quotationDocumentReferenceId: input.partnerRef || null,
  };
}

// _ubl_get_line_allowance_charge_discount_node / _ubl_get_delivery_node_from_delivery_address:
// the purchase BIS3 overlay clears these optional UBL nodes.
export function getPurchaseOrderDiscountNodeClearings(): {
  allowanceChargeReason: null;
  multiplierFactorNumeric: null;
  baseAmount: null;
} {
  return {
    allowanceChargeReason: null,
    multiplierFactorNumeric: null,
    baseAmount: null,
  };
}

export function getPurchaseOrderDeliveryNodeClearings(): {
  actualDeliveryDate: null;
  deliveryLocation: null;
} {
  return { actualDeliveryDate: null, deliveryLocation: null };
}
