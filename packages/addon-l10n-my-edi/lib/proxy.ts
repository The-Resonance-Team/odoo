// Pure proxy-user decisions for the MyInvois integration.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/account_edi_proxy_user.py
//   odoo-old/addons/l10n_my_edi/models/res_company.py
//   odoo-old/addons/l10n_my_edi/models/res_config_settings.py
// The HTTP client, registration and archive writes stay in the caller.

export type ProxyMode = 'demo' | 'prod' | 'test';

/** `_get_proxy_urls` (account_edi_proxy_user.py:29-38): demo is disabled; the test URL can be configured. */
export function proxyUrls(testServerUrl?: string | null): Record<ProxyMode, string | false> {
  return {
    demo: false,
    prod: 'https://l10n-my-edi.api.odoo.com',
    test: testServerUrl || 'https://l10n-my-edi.test.odoo.com',
  };
}

export type ProxyIdentificationResult =
  | { readonly identification: string }
  | { readonly error: string };

/**
 * `_get_proxy_identification` (account_edi_proxy_user.py:40-64): the VAT (TIN)
 * is mandatory; a sole proprietor also registers with the BRN, as
 * `TIN:BRN`.
 */
export function proxyIdentification(input: {
  readonly companyName: string;
  readonly vat?: string | null;
  readonly isSoleProprietor: boolean;
  readonly identificationType?: string | null;
  readonly identificationNumber?: string | null;
}): ProxyIdentificationResult {
  if (!input.vat) {
    return {
      error: `Please fill the TIN of company "${input.companyName}" before enabling the integration with MyInvois.`,
    };
  }
  if (input.isSoleProprietor) {
    if (input.identificationType !== 'BRN' || !input.identificationNumber) {
      return {
        error: `Please fill the Business Registration Number of company "${input.companyName}" before enabling the integration with MyInvois.`,
      };
    }
    return { identification: `${input.vat}:${input.identificationNumber}` };
  }
  return { identification: input.vat };
}

/**
 * `_compute_l10n_my_edi_is_branch` (res_company.py:48-58): a child company
 * sharing country, VAT and identification number with its parent is a branch.
 */
export function isBranch(input: {
  readonly companyFiscalCountryCode?: string | null;
  readonly vat?: string | null;
  readonly identificationNumber?: string | null;
  readonly parent?: {
    readonly fiscalCountryCode?: string | null;
    readonly vat?: string | null;
    readonly identificationNumber?: string | null;
  } | null;
}): boolean {
  const parent = input.parent;
  return Boolean(
    parent &&
    input.companyFiscalCountryCode === 'MY' &&
    parent.fiscalCountryCode === 'MY' &&
    input.vat === parent.vat &&
    input.identificationNumber === parent.identificationNumber,
  );
}

export interface ProxyUserSnapshot {
  readonly proxyType: string;
  readonly ediMode: string;
}

/**
 * `_compute_l10n_my_edi_proxy_user_id` (res_company.py:60-72): branches
 * inherit their parent's proxy user; others take the first user of their mode.
 */
export function selectProxyUser<T extends ProxyUserSnapshot>(input: {
  readonly isBranch: boolean;
  readonly parentProxyUser?: T | null;
  readonly proxyUsers: readonly T[];
  readonly mode: string;
}): T | null {
  if (input.isBranch) {
    return input.parentProxyUser ?? null;
  }
  return (
    input.proxyUsers.find(
      (user) => user.proxyType === 'l10n_my_edi' && user.ediMode === input.mode,
    ) ?? null
  );
}

/** `_onchange_l10n_my_edi_mode` (res_config_settings.py:59-66): the proxy user of the newly selected mode. */
export function proxyUserForMode<T extends ProxyUserSnapshot>(
  proxyUsers: readonly T[],
  mode: string,
): T | null {
  return (
    proxyUsers.find((user) => user.proxyType === 'l10n_my_edi' && user.ediMode === mode) ?? null
  );
}

/** `_compute_l10n_my_edi_show_sole_proprietor` (res_config_settings.py:48-56). */
export function showSoleProprietor(input: {
  readonly vat?: string | null;
  readonly identificationType?: string | null;
}): boolean {
  return Boolean(input.vat && input.vat.startsWith('IG') && input.identificationType === 'BRN');
}

/** `_l10n_my_edi_create_proxy_user` guard (res_company.py:95-103). */
export function proxyUserRegistrationError(isBranchCompany: boolean): string | null {
  return isBranchCompany
    ? 'This company is a branch. E-invoicing registration is managed by the parent company.'
    : null;
}

/** `_l10n_my_edi_contact_proxy` error mapping (account_edi_proxy_user.py:66-81). */
export function contactProxyError(code: string): string {
  if (code === 'proxy_rate_limit_exceeded') {
    return 'You have reached the maximum number of requests allowed in a short period of time. Please wait a few minutes before trying again.';
  }
  return 'The MyInvois server is temporarily unreachable. Please try again later.';
}
