// Pure port of l10n_fr_payment's res.company.write rebrand decision.
//
// Source: odoo-old/addons/l10n_fr_payment/models/res_company.py:9-29 (Odoo 20
// @ 67611077d3ee). The ORM write, the provider search and the xmlid lookup stay
// in the caller: these functions decide which companies changed France
// membership, which providers they select and which branding is written.

import {
  applyWorldlineBranding,
  WORLDLINE_PROVIDER_CODE,
  type BrandingWrite,
  type ImageFileReader,
  type PaymentProviderRef,
} from './branding';
import { isFranceCountry, type CompanyRef } from './france';

/**
 * `write` (res_company.py:10-13): the symmetric difference of the France sets
 * before and after the write, companies that left France first and companies
 * that entered after, like Odoo's `(fr_before - fr_after) + (fr_after - fr_before)`.
 */
export function changedFranceCompanies(
  before: readonly CompanyRef[],
  after: readonly CompanyRef[],
): CompanyRef[] {
  const frBefore = before.filter((company) => isFranceCountry(company.countryCode));
  const frAfter = after.filter((company) => isFranceCountry(company.countryCode));
  const beforeIds = new Set(frBefore.map((company) => company.id));
  const afterIds = new Set(frAfter.map((company) => company.id));
  return [
    ...frBefore.filter((company) => !afterIds.has(company.id)),
    ...frAfter.filter((company) => !beforeIds.has(company.id)),
  ];
}

/** The search domain of res_company.py:15-18, as a plain object. */
export interface WorldlineCompanyDomain {
  readonly code: typeof WORLDLINE_PROVIDER_CODE;
  readonly companyIdIn: readonly number[];
}

/**
 * `write` (res_company.py:15-18): the provider search domain,
 * `[('code', '=', 'worldline'), ('company_id', 'in', updated_companies.ids)]`.
 */
export function worldlineCompanyProviderDomain(
  companyIds: readonly number[],
): WorldlineCompanyDomain {
  return { code: WORLDLINE_PROVIDER_CODE, companyIdIn: [...companyIds] };
}

/**
 * `write` (res_company.py:14-22): the search result, or when it is empty the
 * `payment.payment_provider_worldline` fallback filtered on the updated
 * companies. The search, xmlid lookup and sudo are the caller's.
 */
export function selectRebrandProviders(input: {
  readonly updatedCompanyIds: readonly number[];
  readonly searchedProviders: readonly PaymentProviderRef[];
  readonly fallbackProviders: readonly PaymentProviderRef[];
}): PaymentProviderRef[] {
  if (input.searchedProviders.length > 0) {
    return [...input.searchedProviders];
  }
  return input.fallbackProviders.filter(
    (provider) => provider.company != null && input.updatedCompanyIds.includes(provider.company.id),
  );
}

/**
 * The rebrand decision of `res.company.write` (res_company.py:9-29): no write
 * when no company changed France membership or no provider was found,
 * otherwise the branding writes for the selected providers.
 */
export function companyWriteBranding(input: {
  readonly before: readonly CompanyRef[];
  readonly after: readonly CompanyRef[];
  readonly searchedProviders: readonly PaymentProviderRef[];
  readonly fallbackProviders: readonly PaymentProviderRef[];
  readonly readImage: ImageFileReader;
}): BrandingWrite[] {
  const updatedCompanies = changedFranceCompanies(input.before, input.after);
  if (updatedCompanies.length === 0) {
    return [];
  }
  const providers = selectRebrandProviders({
    updatedCompanyIds: updatedCompanies.map((company) => company.id),
    searchedProviders: input.searchedProviders,
    fallbackProviders: input.fallbackProviders,
  });
  if (providers.length === 0) {
    return [];
  }
  return applyWorldlineBranding(providers, input.readImage);
}
