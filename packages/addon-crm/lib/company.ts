// Pure ports of crm.lead company computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_user_company_ids :263-270
//   _compute_company_currency :272-278
//   _compute_company_id       :302-337
// Recordsets, company searches, env caches and field assignment stay in the
// caller; these functions only decide the resulting values.

export interface UserCompanyIdsInput {
  readonly companyId: number | null;
  /** `self.env['res.company'].search([])`, in search order. */
  readonly allCompanyIds: readonly number[];
}

/**
 * `_compute_user_company_ids` (crm_lead.py:263-270): the lead company when
 * set, otherwise every company (a UX limit, not an access rule).
 */
export function computeUserCompanyIds(input: UserCompanyIdsInput): number[] {
  return input.companyId ? [input.companyId] : [...input.allCompanyIds];
}

export interface CompanyCurrencyInput {
  readonly companyId: number | null;
  /** `company_id.currency_id`; only read when the lead has a company. */
  readonly companyCurrencyId: number | null;
  /** `env.company.currency_id`. */
  readonly currentCompanyCurrencyId: number | null;
}

/**
 * `_compute_company_currency` (crm_lead.py:272-278): the lead company's
 * currency, or the current company's when the lead has none. The SQL variant
 * `_compute_sql_company_currency` (:280-284) is not ported.
 */
export function computeCompanyCurrency(input: CompanyCurrencyInput): number | null {
  return input.companyId ? input.companyCurrencyId : input.currentCompanyCurrencyId;
}

export interface CompanyIdInput {
  /** Existing `company_id`, the proposal the compute starts from. */
  readonly companyId: number | null;
  readonly userId: number | null;
  /** `user_id.company_ids`: every company the user may use. */
  readonly userCompanyIds: readonly number[];
  /** `user_id.company_id`: the user's main company. */
  readonly userMainCompanyId: number | null;
  readonly teamId: number | null;
  readonly teamCompanyId: number | null;
  readonly partnerId: number | null;
  readonly partnerCompanyId: number | null;
  /** `env.company.id`. */
  readonly currentCompanyId: number;
  /** `env.companies.ids`: the companies enabled in context. */
  readonly contextCompanyIds: readonly number[];
}

/**
 * `_compute_company_id` (crm_lead.py:302-337): a coherent proposal is kept;
 * otherwise the new company is team company > user company (respecting the
 * context companies) > partner company > none. The `&` at :333 intersects the
 * user's singleton main company with `env.companies`, so it yields that
 * company or nothing.
 */
export function computeCompanyId(input: CompanyIdInput): number | null {
  let proposal = input.companyId;
  if (proposal) {
    if (input.userId && !input.userCompanyIds.includes(proposal)) {
      proposal = null;
    } else if (input.teamCompanyId && proposal !== input.teamCompanyId) {
      proposal = null;
    } else if (input.teamId && !input.teamCompanyId && !input.userId) {
      proposal = null;
    } else if (
      !input.teamId &&
      !input.userId &&
      (!input.partnerId || input.partnerCompanyId !== proposal)
    ) {
      proposal = null;
    }
  }
  if (proposal) {
    return proposal;
  }
  if (input.teamCompanyId) {
    return input.teamCompanyId;
  }
  if (input.userId) {
    if (input.userCompanyIds.includes(input.currentCompanyId)) {
      return input.currentCompanyId;
    }
    const mainCompanyId = input.userMainCompanyId;
    return mainCompanyId !== null && input.contextCompanyIds.includes(mainCompanyId)
      ? mainCompanyId
      : null;
  }
  if (input.partnerId) {
    return input.partnerCompanyId;
  }
  return null;
}
