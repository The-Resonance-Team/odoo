// Pure port of the Gelato decisions of sale.order and sale.order.line
// (odoo-old/addons/sale_gelato/models/sale_order.py and sale_order_line.py).
// The ORM, the API requests, the post-commit hooks and the chatter stay with
// the caller.

import { validateGelatoAddress, type GelatoAddress } from './address';
import { prepareGelatoFilePayload, type GelatoPrintImage } from './product-images';
import type { GelatoAddressPayload, GelatoItemPayload } from './types';

/** Any line whose product carries a Gelato product UID. */
export function hasGelatoProduct(
  products: readonly { readonly gelatoProductUid?: string | null }[],
): boolean {
  return products.some((product) => Boolean(product.gelatoProductUid));
}

/** `_compute_show_ship_button` (sale_order.py:21-29): hide Deliver for Gelato orders. */
export function computeShowShipButton(input: {
  readonly current: boolean;
  readonly hasGelatoProduct: boolean;
}): boolean {
  return input.hasGelatoProduct ? false : input.current;
}

export const MIXED_GELATO_PRODUCTS_MESSAGE =
  'You cannot mix Gelato products with non-Gelato products in the same order.';

/**
 * `_prevent_mixing_gelato_and_non_gelato_products` (sale_order.py:31-56): the
 * ValidationError message or null. Non-saleable lines (sections, notes) and
 * services may sit next to Gelato products.
 */
export function checkGelatoProductMixing(
  lines: readonly {
    readonly isGelato: boolean;
    readonly saleOk: boolean;
    readonly type: string;
  }[],
): string | null {
  const gelatoLines = lines.filter((line) => line.isGelato);
  const nonGelatoLines = lines.filter(
    (line) => !line.isGelato && line.saleOk && line.type !== 'service',
  );
  if (gelatoLines.length > 0 && nonGelatoLines.length > 0) return MIXED_GELATO_PRODUCTS_MESSAGE;
  return null;
}

export const UNCONFIGURED_GELATO_PRODUCT_MESSAGE = 'You cannot order unconfigured Gelato products.';

/** `_prevent_buying_unconfigured_gelato_products` (sale_order_line.py:25-31). */
export function checkGelatoProductsConfigured(
  templateMissingImages: readonly boolean[],
): string | null {
  return templateMissingImages.some(Boolean) ? UNCONFIGURED_GELATO_PRODUCT_MESSAGE : null;
}

export interface GelatoAddressWarning {
  readonly warning: {
    readonly title: string;
    readonly message: string;
  };
}

/** `_onchange_gelato_validate_shipping_address` (sale_order.py:58-74). */
export function planGelatoShippingAddressWarning(input: {
  readonly hasGelatoProduct: boolean;
  readonly address: GelatoAddress;
}): GelatoAddressWarning | null {
  if (!input.hasGelatoProduct) return null;
  const message = validateGelatoAddress(input.address);
  if (!message) return null;
  return { warning: { title: 'The address is incorrect.', message } };
}

/** `action_open_delivery_wizard` (sale_order.py:76-87): preset the Gelato carrier. */
export function shouldPresetGelatoCarrier(input: {
  readonly carrierRecompute: boolean;
  readonly hasGelatoProduct: boolean;
}): boolean {
  return !input.carrierRecompute && input.hasGelatoProduct;
}

/** `action_confirm` (sale_order.py:89-100): validate the address, then send the order. */
export function planGelatoOrderConfirmation(input: {
  readonly hasGelatoProduct: boolean;
  readonly shippingAddress: GelatoAddress;
}): { readonly sendToGelato: boolean; readonly addressError: string | null } {
  if (!input.hasGelatoProduct) return { sendToGelato: false, addressError: null };
  return {
    sendToGelato: true,
    addressError: validateGelatoAddress(input.shippingAddress),
  };
}

/** `_create_order_on_gelato` (sale_order.py:114-115): the delivery line's method UID. */
export function selectGelatoShipmentMethodUid(
  lines: readonly { readonly isDelivery: boolean; readonly defaultCode?: string | null }[],
): string {
  const deliveryLine = lines.find(
    (line) => line.isDelivery && (line.defaultCode === 'normal' || line.defaultCode === 'express'),
  );
  return deliveryLine?.defaultCode || 'cheapest';
}

/** One order line as `_gelato_prepare_items_payload` reads it. */
export interface GelatoItemLineInput {
  readonly productId: number;
  readonly productUid: string | null | undefined;
  readonly quantity: number;
  readonly variantImages: readonly GelatoPrintImage[];
  readonly templateImages: readonly GelatoPrintImage[];
}

/**
 * `_gelato_prepare_items_payload` (sale_order.py:152-179): variant images with
 * a print file override template images of the same placement; the recordset
 * union keeps the variant images first. Raises GelatoPrintImageError when a
 * selected image has no file.
 */
export function prepareGelatoItemsPayload(input: {
  readonly baseUrl: string;
  readonly lines: readonly GelatoItemLineInput[];
}): GelatoItemPayload[] {
  const itemsPayload: GelatoItemPayload[] = [];
  for (const line of input.lines) {
    if (!line.productUid) continue;
    const definedVariantImages = line.variantImages.filter((image) => image.raw);
    const definedNames = definedVariantImages.map((image) => image.name);
    const remainingTemplateImages = line.templateImages.filter(
      (image) => !definedNames.includes(image.name),
    );
    const lineImages = [...definedVariantImages, ...remainingTemplateImages];
    itemsPayload.push({
      itemReferenceId: line.productId,
      productUid: line.productUid,
      files: lineImages.map((image) => prepareGelatoFilePayload(image, input.baseUrl)),
      quantity: Math.trunc(line.quantity), // int(product_uom_qty)
    });
  }
  return itemsPayload;
}

/** The order creation payload of `_create_order_on_gelato` (sale_order.py:102-151). */
export interface GelatoOrderPayload {
  readonly orderType: 'draft';
  readonly orderReferenceId: number;
  readonly customerReferenceId: string;
  readonly currency: string;
  readonly items: readonly GelatoItemPayload[];
  readonly shipmentMethodUid: string;
  readonly shippingAddress: GelatoAddressPayload;
}

export function buildGelatoOrderPayload(input: {
  readonly orderId: number;
  readonly partnerId: number;
  readonly currency: string;
  readonly items: readonly GelatoItemPayload[];
  readonly shipmentMethodUid: string;
  readonly shippingAddress: GelatoAddressPayload;
}): GelatoOrderPayload {
  return {
    orderType: 'draft', // Confirmed/deleted later by the post-commit hooks.
    orderReferenceId: input.orderId,
    customerReferenceId: `Odoo Partner #${input.partnerId}`,
    currency: input.currency,
    items: input.items,
    shipmentMethodUid: input.shipmentMethodUid,
    shippingAddress: input.shippingAddress,
  };
}
