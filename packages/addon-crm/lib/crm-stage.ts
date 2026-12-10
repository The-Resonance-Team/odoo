// Pure port of Odoo 20 crm.stage master data.
// Source: odoo-old/addons/crm/models/crm_stage.py (85 lines).
// Recordsets, ORM context, SQL and the kanban UI stay in the caller: these
// functions only decide a value, build a domain or return the warning Odoo
// would show.

export type StageDomainOperator = 'in' | '=';

export interface StageDomainCondition {
  readonly op: 'condition';
  readonly field: 'team_ids';
  readonly operator: StageDomainOperator;
  readonly value: readonly bigint[] | false;
}

export interface StageDomainGroup {
  readonly op: 'or';
  readonly operands: readonly StageDomainCondition[];
}

/**
 * `_get_visible_stages_domain` (crm_stage.py:39-42):
 * `Domain("team_ids", "in", team_ids) | Domain("team_ids", "=", False)`.
 * The port returns the logical domain as a tagged tree; the ORM search stays
 * in the caller.
 */
export function getVisibleStagesDomain(teamIds: readonly bigint[]): StageDomainGroup {
  return {
    op: 'or',
    operands: [
      { op: 'condition', field: 'team_ids', operator: 'in', value: [...teamIds] },
      { op: 'condition', field: 'team_ids', operator: '=', value: false },
    ],
  };
}

export interface StageOrderValues {
  /** `sequence`; the column is nullable in the rewrite. */
  readonly sequence: number | null;
  /** The resolved stage name (the rewrite stores a translated jsonb value). */
  readonly name: string;
  readonly id: bigint;
}

function compareSequence(a: number | null, b: number | null): number {
  if (a === b) {
    return 0;
  }
  // PostgreSQL ASC puts NULL last; the Odoo _order does not override it.
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  return a < b ? -1 : 1;
}

/**
 * `_order = "sequence, name, id"` (crm_stage.py:25): ascending sequence, then
 * name, then id. Name comparison is code-unit order on the resolved name; the
 * database jsonb/collation order is not reproduced (docs/diff/crm-master.md).
 */
export function compareStages(a: StageOrderValues, b: StageOrderValues): number {
  const bySequence = compareSequence(a.sequence, b.sequence);
  if (bySequence !== 0) {
    return bySequence;
  }
  if (a.name !== b.name) {
    return a.name < b.name ? -1 : 1;
  }
  if (a.id !== b.id) {
    return a.id < b.id ? -1 : 1;
  }
  return 0;
}

export interface StagePipelineValues extends StageOrderValues {
  readonly fold: boolean | null;
}

/**
 * `_stage_find` order (crm_lead.py:1001, `order='sequence, id'`): ascending
 * sequence, then id. This is NOT the record `_order` of compareStages.
 */
export function compareStageSelection(a: StageOrderValues, b: StageOrderValues): number {
  const bySequence = compareSequence(a.sequence, b.sequence);
  if (bySequence !== 0) {
    return bySequence;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * `fold` (crm_stage.py:34-35) marks a stage folded in the pipeline; stage
 * selection excludes folded stages (`('fold', '=', False)`,
 * crm_lead.py:343) and orders the rest by `sequence, id` (crm_lead.py:1001,
 * compareStageSelection), not by the record `_order`. Team visibility is a
 * separate filter (getVisibleStagesDomain). The kanban folding is UI.
 */
export function getPipelineStages<T extends StagePipelineValues>(stages: readonly T[]): T[] {
  return stages.filter((stage) => stage.fold !== true).sort(compareStageSelection);
}

export interface IsWonWarningValues {
  /** `self._origin` is set: the stage already exists in the database. */
  readonly hasOrigin: boolean;
}

export interface IsWonWarning {
  readonly title: string;
  readonly message: string;
}

/**
 * `_onchange_is_won` (crm_stage.py:57-68): changing `is_won` on an existing
 * stage warns that the opportunities' probabilities are recomputed on save;
 * a new stage has no origin and shows no warning.
 */
export function computeIsWonWarning(values: IsWonWarningValues): IsWonWarning | null {
  if (!values.hasOrigin) {
    return null;
  }
  return {
    title: 'Do you really want to update this stage?',
    message:
      "Changing the value of 'Is Won Stage' may induce a large number of operations, as the probabilities of opportunities in this stage will be recomputed on saving.",
  };
}
