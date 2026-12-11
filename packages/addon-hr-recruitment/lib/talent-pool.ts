// Pure ports of Odoo 20 hr.talent.pool fields and checks.
// Source: odoo-old/addons/hr_recruitment/models/hr_talent_pool.py and the
// talent-pool parts of hr_applicant.py (pinned 67611077d3ee). The ORM
// defaults, the random source and the mail thread stay in the caller.

/** The hr.applicant fields `_compute_talent_count` reads. */
export interface TalentRow {
  readonly active: boolean;
  /** `talent_pool_ids`. */
  readonly talentPoolIds: readonly bigint[];
}

/**
 * `_compute_talent_count` (:47-53): active talents per pool, seeded at 0 for
 * every pool. The `_read_group` keeps the default active test and groups by
 * `talent_pool_ids`, so a talent in two pools counts in both.
 */
export function computeTalentCount(
  poolIds: readonly bigint[],
  talents: readonly TalentRow[],
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>(poolIds.map((poolId) => [poolId, 0]));
  for (const talent of talents) {
    if (!talent.active) {
      continue;
    }
    for (const poolId of talent.talentPoolIds) {
      if (counts.has(poolId)) {
        counts.set(poolId, (counts.get(poolId) ?? 0) + 1);
      }
    }
  }
  return counts;
}

/**
 * `_get_default_color` (:12-13): `randint(1, 11)`, inclusive. `random` is a
 * uniform draw in [0, 1) supplied by the caller; the result is clamped to the
 * Odoo range.
 */
export function getDefaultTalentPoolColor(random: number): number {
  return Math.min(11, Math.max(1, 1 + Math.floor(random * 11)));
}

/**
 * `name` is `required=True` (:16). The ORM raises its generic required-field
 * report; the port returns a short descriptor instead (see the ledger).
 */
export function checkTalentPoolName(name: string | null | undefined): string | null {
  if (!name) {
    return 'The talent pool title is required.';
  }
  return null;
}

export interface TalentPoolRequiredValues {
  /** The record's own id; null on a new record. */
  readonly applicantId: bigint | null;
  /** `pool_applicant_id`: the talent this application is linked to. */
  readonly poolApplicantId: bigint | null;
  /** `talent_pool_ids`. */
  readonly talentPoolIds: readonly bigint[];
}

/**
 * `hr.applicant._check_talent_pool_required` (hr_applicant.py:167-171): a
 * talent must belong to at least one pool. The constraint runs on
 * `talent_pool_ids` and `pool_applicant_id` writes; the record is a talent
 * when its `pool_applicant_id` is itself (`pool_applicant_id == self`), and an
 * empty many2one never equals a record. The caller raises the ValidationError.
 */
export function checkTalentPoolRequired(values: TalentPoolRequiredValues): string | null {
  const isTalent = values.poolApplicantId !== null && values.poolApplicantId === values.applicantId;
  if (isTalent && values.talentPoolIds.length === 0) {
    return 'Talent must belong to at least one Talent Pool.';
  }
  return null;
}

export interface TalentPoolDefaultsValues {
  /** `env.company.id`. */
  readonly companyId: bigint | null;
  /** `env.user.id`. */
  readonly userId: bigint | null;
  /** Uniform draw in [0, 1) for the color default. */
  readonly random: number;
}

export interface TalentPoolDefaults {
  readonly companyId: bigint | null;
  readonly poolManagerId: bigint | null;
  readonly color: number;
}

/**
 * Field defaults of hr.talent.pool: `company_id` is the current company
 * (:17-22), `pool_manager` is the current user (:23-31) and `color` is the
 * random default (:39).
 */
export function getTalentPoolDefaults(values: TalentPoolDefaultsValues): TalentPoolDefaults {
  return {
    companyId: values.companyId,
    poolManagerId: values.userId,
    color: getDefaultTalentPoolColor(values.random),
  };
}
