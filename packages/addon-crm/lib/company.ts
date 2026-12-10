// Pure ports of crm.lead company computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_user_company_ids :263-270
//   _compute_company_currency :272-278
//   _compute_company_id       :302-337
// Recordsets, company searches, env caches and field assignment stay in the
// caller; these functions only decide the resulting values.

export interface CompanyIdsInput {
  readonly companyId: bigint | null;
  /** `self.env['res.company'].search([])`, in search order. */
  readonly allCompanyIds: readonly bigint[];
}

/**
 * The company when set, otherwise every company: the shared shape of
 * `_compute_user_company_ids` and `_compute_member_company_ids` (crm-team).
 * A record id is a positive bigint, so null is the only unset value.
 */
export function computeScopedCompanyIds(input: CompanyIdsInput): bigint[] {
  return input.companyId !== null ? [input.companyId] : [...input.allCompanyIds];
}

export type UserCompanyIdsInput = CompanyIdsInput;

/**
 * `_compute_user_company_ids` (crm_lead.py:263-270): the lead company when
 * set, otherwise every company (a UX limit, not an access rule).
 */
export function computeUserCompanyIds(input: UserCompanyIdsInput): bigint[] {
  return computeScopedCompanyIds(input);
}

export interface CompanyCurrencyInput {
  readonly companyId: bigint | null;
  /** `company_id.currency_id`; only read when the lead has a company. */
  readonly companyCurrencyId: bigint | null;
  /** `env.company.currency_id`. */
  readonly currentCompanyCurrencyId: bigint | null;
}

/**
 * `_compute_company_currency` (crm_lead.py:272-278): the lead company's
 * currency, or the current company's when the lead has none. The SQL variant
 * `_compute_sql_company_currency` (:280-284) is not ported.
 */
export function computeCompanyCurrency(input: CompanyCurrencyInput): bigint | null {
  return input.companyId ? input.companyCurrencyId : input.currentCompanyCurrencyId;
}

export interface CompanyIdInput {
  /** Existing `company_id`, the proposal the compute starts from. */
  readonly companyId: bigint | null;
  readonly userId: bigint | null;
  /** `user_id.company_ids`: every company the user may use. */
  readonly userCompanyIds: readonly bigint[];
  /** `user_id.company_id`: the user's main company. */
  readonly userMainCompanyId: bigint | null;
  readonly teamId: bigint | null;
  readonly teamCompanyId: bigint | null;
  readonly partnerId: bigint | null;
  readonly partnerCompanyId: bigint | null;
  /** `env.company.id`. */
  readonly currentCompanyId: bigint;
  /** `env.companies.ids`: the companies enabled in context. */
  readonly contextCompanyIds: readonly bigint[];
}

/**
 * `_compute_company_id` (crm_lead.py:302-337): a coherent proposal is kept;
 * otherwise the new company is team company > user company (respecting the
 * context companies) > partner company > none. The `&` at :333 intersects the
 * user's singleton main company with `env.companies`, so it yields that
 * company or nothing.
 */
export function computeCompanyId(input: CompanyIdInput): bigint | null {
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
