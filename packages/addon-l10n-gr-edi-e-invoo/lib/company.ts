/**
 * Proxy-user selection for a company.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/res_company.py:8-22`.
 */
import { L10N_GR_EDI_PROXY_TYPE } from './proxy';

/** Proxy environment, Odoo's `edi_mode` selection. */
export type EdiMode = 'test' | 'prod';

/** One term of an Odoo domain. */
export type DomainTerm = [field: string, operator: string, value: string | number];

/**
 * Environment used to reach the proxy.
 *
 * Odoo 20 `res_company.py:10`: the company's `l10n_gr_edi_test_env` flag
 * picks `test`, otherwise `prod`.
 */
export function ediModeForCompany(testEnv: boolean): EdiMode {
  return testEnv ? 'test' : 'prod';
}

/**
 * Domain of the proxy user of a company in one environment.
 *
 * Odoo 20 `res_company.py:12-16`: company, Greek proxy type and EDI mode.
 */
export function proxyUserDomain(companyId: number, ediMode: EdiMode): DomainTerm[] {
  return [
    ['company_id', '=', companyId],
    ['proxy_type', '=', L10N_GR_EDI_PROXY_TYPE],
    ['edi_mode', '=', ediMode],
  ];
}

/** What Odoo does once the proxy user search is done. */
export interface ProxyUserPlan {
  ediMode: EdiMode;
  domain: DomainTerm[];
  action: 'reuse' | 'register';
}

/**
 * Decide whether an existing proxy user is reused or a new one registered.
 *
 * Odoo 20 `res_company.py:8-22` (`_l10n_gr_edi_get_or_create_proxy_user`):
 * search for the domain, return it when found, otherwise lock the company and
 * register a user for the same mode. The search, lock and registration are ORM
 * side effects left to the caller.
 */
export function planProxyUser(input: {
  companyId: number;
  testEnv: boolean;
  existing: boolean;
}): ProxyUserPlan {
  const ediMode = ediModeForCompany(input.testEnv);
  return {
    ediMode,
    domain: proxyUserDomain(input.companyId, ediMode),
    action: input.existing ? 'reuse' : 'register',
  };
}
