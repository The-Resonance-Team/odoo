// Pure ports of Odoo 20 project.project checks and onchange decisions.
// Source: odoo-old/addons/project/models/project_project.py
//   _onchange_company_id            :248-258
//   _inverse_company_id             :355-376
//   _ensure_stage_has_same_company  :881-893
// The ORM writes, searches and translated UserErrors stay in the caller: these
// functions return an error descriptor instead of raising.

export interface CompanyOnchangeValues {
  readonly hasStageGroup: boolean;
  readonly stageCompanyId: bigint | null;
  readonly companyId: bigint | null;
  readonly userId: bigint | null;
  /** `user_id.company_ids`. */
  readonly userCompanyIds: readonly bigint[];
}

export interface CompanyOnchangeDecision {
  /** The stage must be replaced by the first stage of the new company. */
  readonly resetStage: boolean;
  /** The project manager is not allowed in the new company. */
  readonly clearUser: boolean;
}

/**
 * `_onchange_company_id` (project_project.py:248-258): when the user manages
 * project stages and the stage belongs to another company, the stage is
 * re-searched; a manager outside the new company is cleared. The stage search
 * itself is not ported.
 */
export function computeCompanyOnchange(values: CompanyOnchangeValues): CompanyOnchangeDecision {
  return {
    resetStage:
      values.hasStageGroup &&
      values.stageCompanyId !== null &&
      values.stageCompanyId !== values.companyId,
    clearUser:
      values.companyId !== null &&
      values.userId !== null &&
      !values.userCompanyIds.includes(values.companyId),
  };
}

export interface AnalyticAccountState {
  readonly companyId: bigint | null;
  readonly projectCount: number;
  readonly hasLines: boolean;
}

export interface ProjectCompanyCheckValues {
  readonly companyId: bigint | null;
  readonly partnerCompanyId: bigint | null;
  readonly account: AnalyticAccountState | null;
}

export type ProjectCompanyError =
  | { readonly code: 'partner_company_mismatch' }
  | {
      readonly code: 'account_company_locked';
      readonly reason: 'multiple_projects' | 'analytic_lines';
    };

/**
 * `_inverse_company_id` (project_project.py:355-376): a project company must
 * match its customer's company, and an analytic account already shared by
 * several projects or holding analytic lines locks the company. Odoo raises
 * a translated `UserError`; the port names the failing check.
 */
export function checkProjectCompanyConsistency(
  values: ProjectCompanyCheckValues,
): ProjectCompanyError | null {
  const partnerCompanyId = values.partnerCompanyId;
  if (
    partnerCompanyId !== null &&
    values.companyId !== null &&
    values.companyId !== partnerCompanyId
  ) {
    return { code: 'partner_company_mismatch' };
  }
  const account = values.account;
  if (!account || account.companyId === null) {
    return null;
  }
  if ((account.projectCount > 1 || account.hasLines) && values.companyId !== account.companyId) {
    return {
      code: 'account_company_locked',
      reason: account.projectCount > 1 ? 'multiple_projects' : 'analytic_lines',
    };
  }
  return null;
}

/**
 * `_inverse_company_id` (project_project.py:375-376): the account company
 * follows the project company, or the customer company when the project has
 * none. Only reached when the consistency checks pass and the account exists.
 */
export function computeAccountCompanyId(
  companyId: bigint | null,
  partnerCompanyId: bigint | null,
): bigint | null {
  return companyId ?? partnerCompanyId;
}

export interface StageCompanyCheckValues {
  readonly projectCompanyId: bigint | null;
  readonly stageCompanyId: bigint | null;
}

export type StageCompanyError =
  | {
      readonly code: 'project_company_mismatch';
      readonly projectCompanyId: bigint;
      readonly stageCompanyId: bigint;
    }
  | {
      readonly code: 'project_has_no_company';
      readonly stageCompanyId: bigint;
    };

/**
 * `_ensure_stage_has_same_company` (project_project.py:881-893): a stage with a
 * company cannot be set on a project of another company, and a stage company
 * without a project company is an error too. Odoo picks one of two translated
 * messages; the port returns the variant.
 */
export function checkProjectStageCompany(
  values: StageCompanyCheckValues,
): StageCompanyError | null {
  const stageCompanyId = values.stageCompanyId;
  if (stageCompanyId === null || stageCompanyId === values.projectCompanyId) {
    return null;
  }
  if (values.projectCompanyId === null) {
    return { code: 'project_has_no_company', stageCompanyId };
  }
  return {
    code: 'project_company_mismatch',
    projectCompanyId: values.projectCompanyId,
    stageCompanyId,
  };
}
