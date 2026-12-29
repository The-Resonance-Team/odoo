// Pure port of the Gelato print-image behavior of product.document and
// product.product (odoo-old/addons/sale_gelato/models/product_document.py,
// product_product.py) and the print-image planning of product.template.
// The ORM commands and the web base URL stay with the caller.

import { GELATO_PRINT_AREA_ALIASES } from './constants';
import type { GelatoFilePayload } from './types';

/** The UserError of `_gelato_prepare_file_payload` when the document has no file. */
export class GelatoPrintImageError extends Error {
  constructor() {
    super('Print images must be set on products before they can be ordered.');
    this.name = 'GelatoPrintImageError';
  }
}

/** A product.document as the print-image code reads it. */
export interface GelatoPrintImage {
  readonly id: number;
  readonly name: string;
  readonly raw: boolean;
  readonly attachmentId: number;
  readonly accessToken: string;
}

/** `_gelato_prepare_file_payload` (product_document.py:13-29). */
export function prepareGelatoFilePayload(
  image: GelatoPrintImage,
  baseUrl: string,
): GelatoFilePayload {
  if (!image.raw) throw new GelatoPrintImageError();
  const queryString = `access_token=${image.accessToken}`;
  return {
    type: image.name.toLowerCase(), // Gelato requires lowercase types.
    url: `${baseUrl}/web/content/${image.attachmentId}?${queryString}`,
  };
}

/** `_compute_gelato_missing_images` (product_template.py:44-49): any print image without a file. */
export function computeGelatoMissingImages(images: readonly { readonly raw: boolean }[]): boolean {
  return images.some((image) => !image.raw);
}

/** A printArea is stored lowercased; '1' and 'front' are stored as 'default' (product_template.py:180-189). */
export function normalizeGelatoPrintArea(printArea: string): string {
  const lowered = printArea.toLowerCase();
  return lowered in GELATO_PRINT_AREA_ALIASES
    ? GELATO_PRINT_AREA_ALIASES[lowered as keyof typeof GELATO_PRINT_AREA_ALIASES]
    : lowered;
}

export interface GelatoImagePlaceholder {
  readonly printArea: string;
}

export interface GelatoTemplateImagesInfo {
  readonly variants: readonly {
    readonly imagePlaceholders: readonly GelatoImagePlaceholder[];
  }[];
}

export interface GelatoProductDocument {
  readonly name: string;
}

/**
 * `_create_print_images_from_gelato_info` (product_template.py:173-207): the
 * documents to create, one per still-absent placement of the first variant.
 * The existing documents must already be scoped to this template and is_gelato.
 */
export function planGelatoPrintImageNames(
  templateInfo: GelatoTemplateImagesInfo,
  existingDocuments: readonly GelatoProductDocument[],
): string[] {
  const firstVariant = templateInfo.variants[0];
  if (!firstVariant) throw new RangeError('template_info["variants"][0] does not exist');
  const documentNames = existingDocuments.map((document) => document.name.toLowerCase());
  const plannedNames: string[] = [];
  for (const placeholder of firstVariant.imagePlaceholders) {
    const printArea = normalizeGelatoPrintArea(placeholder.printArea);
    // ("name", "ilike", printArea): a case-insensitive substring match.
    const found = [...documentNames, ...plannedNames].some((name) => name.includes(printArea));
    if (!found) plannedNames.push(printArea);
  }
  return plannedNames;
}

/** The create command of `action_generate_variant_gelato_images` (product_product.py:31-41). */
export interface GelatoVariantImageCommand {
  readonly name: string;
  readonly resId: number;
  readonly resModel: 'product.product';
  readonly isGelato: true;
}

export interface GelatoVariantImagePlan {
  readonly existingPlacements: readonly string[];
  readonly missingPlacements: readonly string[];
  readonly commands: readonly GelatoVariantImageCommand[];
}

/** `action_generate_variant_gelato_images` (product_product.py:21-49): missing placements and their commands. */
export function planVariantGelatoImages(input: {
  readonly variantId: number;
  readonly templateImageNames: readonly string[];
  readonly variantImageNames: readonly string[];
}): GelatoVariantImagePlan {
  const existingPlacements = input.variantImageNames;
  const missingPlacements = input.templateImageNames.filter(
    (name) => !existingPlacements.includes(name),
  );
  return {
    existingPlacements,
    missingPlacements,
    commands: missingPlacements.map((name) => ({
      name,
      resId: input.variantId,
      resModel: 'product.product',
      isGelato: true,
    })),
  };
}
