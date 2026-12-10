// Pure ports of Odoo 20 project.project company computes.
// Source: odoo-old/addons/project/models/project_project.py
//   _compute_company_id            :331-338
//   _compute_allowed_internal_user_ids :340-349
//   _compute_resource_calendar_id  :351-354
//   _compute_currency_id           :419-423
// Recordsets and caches stay in the caller: these functions only decide the
// resulting values from already-read rows.

export interface ProjectCompanyValues {
  /** The proposal the compute starts from (the current `company_id`). */
  readonly companyId: bigint | null;
  /** `account_id.company_id`. */
  readonly accountCompanyId: bigint | null;
  /** `partner_id.company_id`. */
  readonly partnerCompanyId: bigint | null;
}

/**
 * `_compute_company_id` (project_project.py:331-338): the analytic account
 * company wins, then the customer company when the project still has none.
 * The compute is readonly=False, so an existing coherent company is kept.
 */
export function computeCompanyId(values: ProjectCompanyValues): bigint | null {
  let companyId = values.companyId;
  if (values.accountCompanyId !== null) {
    companyId = values.accountCompanyId;
  }
  if (companyId === null && values.partnerCompanyId !== null) {
    companyId = values.partnerCompanyId;
  }
  return companyId;
}

export interface InternalUser {
  readonly id: bigint;
  /** `company_ids._origin`: companies already stored, not new records. */
  readonly originCompanyIds: readonly bigint[];
}

export interface AllowedInternalUserValues {
  readonly companyId: bigint | null;
  /** The current m2m value, in its read order. */
  readonly allowedUserIds: readonly bigint[];
  /** Must describe every id in `allowedUserIds`. */
  readonly users: readonly InternalUser[];
  /** `user_id` (project manager). */
  readonly userId: bigint | null;
  readonly privacyVisibility: string;
}

/**
 * `_compute_allowed_internal_user_ids` (project_project.py:340-349): with a
 * company, team members outside it are removed; then the project manager is
 * added when the visibility is restricted to followers or invited users.
 * The m2m `|=` keeps existing order and appends the manager.
 */
export function computeAllowedInternalUserIds(values: AllowedInternalUserValues): bigint[] {
  const usersById = new Map(values.users.map((user) => [user.id, user]));
  const companyId = values.companyId;
  const allowed =
    companyId === null
      ? [...values.allowedUserIds]
      : values.allowedUserIds.filter((id) => {
          const user = usersById.get(id);
          return user !== undefined && user.originCompanyIds.includes(companyId);
        });
  if (
    values.userId !== null &&
    (values.privacyVisibility === 'followers' || values.privacyVisibility === 'invited_users') &&
    !allowed.includes(values.userId)
  ) {
    allowed.push(values.userId);
  }
  return allowed;
}

/**
 * `_compute_resource_calendar_id` (project_project.py:351-354): the project
 * company's working time, falling back to the current company's. The fallback
 * covers both a project without company and a company without calendar.
 */
export function computeResourceCalendarId(
  companyCalendarId: bigint | null,
  currentCompanyCalendarId: bigint | null,
): bigint | null {
  return companyCalendarId ?? currentCompanyCalendarId;
}

/**
 * `_compute_currency_id` (project_project.py:419-423): the project company's
 * currency, or the current company's. The SQL variant
 * `_compute_sql_currency_id` (:424-426) is not ported.
 */
export function computeCurrencyId(
  companyCurrencyId: bigint | null,
  currentCompanyCurrencyId: bigint | null,
): bigint | null {
  return companyCurrencyId ?? currentCompanyCurrencyId;
}
