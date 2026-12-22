// Pure port of l10n_fr_payment's payment.provider branding.
//
// Source: odoo-old/addons/l10n_fr_payment/models/payment_provider.py (Odoo 20
// @ 67611077d3ee). The ORM create/write, sudo and file lookup stay in the
// caller: these functions decide which providers are rebranded and with which
// values.

import { isFranceCountry, type CompanyRef } from './france';

/** The Worldline technical code (payment_provider.py:13-14, :26-27). */
export const WORLDLINE_PROVIDER_CODE = 'worldline';

/** The xmlid fallback provider (res_company.py:19, __init__.py:9 and :18). */
export const WORLDLINE_PROVIDER_XMLID = 'payment.payment_provider_worldline';

/** `_apply_default_worldline_branding` name (payment_provider.py:35). */
export const DEFAULT_WORLDLINE_NAME = 'Worldline';

/** `_apply_fr_worldline_branding` name (payment_provider.py:42). */
export const FR_WORLDLINE_NAME = 'CAWL (Worldline)';

/** `_apply_default_worldline_branding` icon (payment_provider.py:34). */
export const DEFAULT_WORLDLINE_ICON_PATH = 'payment_worldline/static/description/icon.png';

/** `_apply_fr_worldline_branding` icon (payment_provider.py:41). */
export const FR_WORLDLINE_ICON_PATH = 'l10n_fr_payment/static/description/worldline_cawl.png';

/** A payment.provider reduced to the fields the branding reads. */
export interface PaymentProviderRef {
  readonly id: number;
  readonly code: string;
  /** `company_id`; required in Odoo, null only for an unsaved record. */
  readonly company: CompanyRef | null;
}

/** The values the branding methods pass to `sudo().write`. */
export interface WorldlineBrandingValues {
  readonly name: string;
  /** `image_128`, set only for a non-empty image (Python bytes truthiness). */
  readonly image128?: Uint8Array;
}

/**
 * The caller's `file_open(path, 'rb', filter_ext=('.png',))` lookup: the image
 * bytes, or null when the file is missing (Odoo's FileNotFoundError).
 */
export type ImageFileReader = (imagePath: string) => Uint8Array | null;

/**
 * `_load_image_binary` (payment_provider.py:17-23): a png path is read, any
 * other extension is rejected before opening (`file_path` raises ValueError,
 * odoo/tools/misc.py:212-213) and a missing file yields false. Addons-path
 * resolution and the binary asset belong to the injected reader.
 */
export function loadImageBinary(imagePath: string, readImage: ImageFileReader): Uint8Array | null {
  if (!imagePath.toLowerCase().endsWith('.png')) {
    return null;
  }
  return readImage(imagePath);
}

/**
 * `_apply_default_worldline_branding` (payment_provider.py:33-38): the
 * Worldline name, plus `image_128` only when the loaded image is truthy.
 */
export function defaultWorldlineBranding(image: Uint8Array | null): WorldlineBrandingValues {
  const values: WorldlineBrandingValues = { name: DEFAULT_WORLDLINE_NAME };
  if (image && image.length > 0) {
    return { ...values, image128: image };
  }
  return values;
}

/**
 * `_apply_fr_worldline_branding` (payment_provider.py:40-45): the CAWL name,
 * plus `image_128` only when the loaded image is truthy.
 */
export function frWorldlineBranding(image: Uint8Array | null): WorldlineBrandingValues {
  const values: WorldlineBrandingValues = { name: FR_WORLDLINE_NAME };
  if (image && image.length > 0) {
    return { ...values, image128: image };
  }
  return values;
}

/** One `sudo().write` call: the providers it targets and the values. */
export interface BrandingWrite {
  readonly providerIds: readonly number[];
  readonly values: WorldlineBrandingValues;
}

/**
 * `_apply_worldline_branding` (payment_provider.py:25-31): French companies'
 * providers get the CAWL branding and all others the default branding, the
 * French group written first. Recordsets map to provider ids; the writes are
 * the caller's.
 */
export function applyWorldlineBranding(
  providers: readonly PaymentProviderRef[],
  readImage: ImageFileReader,
): BrandingWrite[] {
  const frProviders = providers.filter(
    (provider) => provider.company != null && isFranceCountry(provider.company.countryCode),
  );
  const frIds = new Set(frProviders.map((provider) => provider.id));
  const nonFrProviders = providers.filter((provider) => !frIds.has(provider.id));
  const writes: BrandingWrite[] = [];
  if (frProviders.length > 0) {
    writes.push({
      providerIds: frProviders.map((provider) => provider.id),
      values: frWorldlineBranding(loadImageBinary(FR_WORLDLINE_ICON_PATH, readImage)),
    });
  }
  if (nonFrProviders.length > 0) {
    writes.push({
      providerIds: nonFrProviders.map((provider) => provider.id),
      values: defaultWorldlineBranding(loadImageBinary(DEFAULT_WORLDLINE_ICON_PATH, readImage)),
    });
  }
  return writes;
}

/**
 * `create` (payment_provider.py:13): only providers whose technical code is
 * Worldline are rebranded.
 */
export function isWorldlineProvider(provider: { readonly code: string }): boolean {
  return provider.code === WORLDLINE_PROVIDER_CODE;
}

/**
 * `create` (payment_provider.py:10-15): the branding writes for the newly
 * created Worldline providers; the create itself is the caller's.
 */
export function brandingForCreatedProviders(
  createdProviders: readonly PaymentProviderRef[],
  readImage: ImageFileReader,
): BrandingWrite[] {
  return applyWorldlineBranding(createdProviders.filter(isWorldlineProvider), readImage);
}
