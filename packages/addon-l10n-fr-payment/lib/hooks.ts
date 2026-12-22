// Pure port of l10n_fr_payment's post-install and uninstall hooks.
//
// Source: odoo-old/addons/l10n_fr_payment/__init__.py:6-21 (Odoo 20 @
// 67611077d3ee). The provider search, the xmlid lookup and the sudo writes stay
// in the caller: these functions decide which providers are selected and which
// branding is written.

import {
  applyWorldlineBranding,
  defaultWorldlineBranding,
  DEFAULT_WORLDLINE_ICON_PATH,
  loadImageBinary,
  type BrandingWrite,
  type ImageFileReader,
  type PaymentProviderRef,
} from './branding';

/**
 * `post_init_hook` and `uninstall_hook` (__init__.py:7-10, :16-19): the
 * providers found by the Worldline code search, or the
 * `payment.payment_provider_worldline` record when that search is empty.
 */
export function selectWorldlineProviders(
  searchedProviders: readonly PaymentProviderRef[],
  fallbackProviders: readonly PaymentProviderRef[],
): PaymentProviderRef[] {
  return searchedProviders.length > 0 ? [...searchedProviders] : [...fallbackProviders];
}

/**
 * `post_init_hook` (__init__.py:6-12): apply the France/default branding to
 * every selected provider; nothing when there are none.
 */
export function postInitBranding(
  searchedProviders: readonly PaymentProviderRef[],
  fallbackProviders: readonly PaymentProviderRef[],
  readImage: ImageFileReader,
): BrandingWrite[] {
  const providers = selectWorldlineProviders(searchedProviders, fallbackProviders);
  if (providers.length === 0) {
    return [];
  }
  return applyWorldlineBranding(providers, readImage);
}

/**
 * `uninstall_hook` (__init__.py:15-21): every selected provider gets the
 * default Worldline branding, whichever country its company is in; nothing
 * when there are none.
 */
export function uninstallBranding(
  searchedProviders: readonly PaymentProviderRef[],
  fallbackProviders: readonly PaymentProviderRef[],
  readImage: ImageFileReader,
): BrandingWrite[] {
  const providers = selectWorldlineProviders(searchedProviders, fallbackProviders);
  if (providers.length === 0) {
    return [];
  }
  return [
    {
      providerIds: providers.map((provider) => provider.id),
      values: defaultWorldlineBranding(loadImageBinary(DEFAULT_WORLDLINE_ICON_PATH, readImage)),
    },
  ];
}
