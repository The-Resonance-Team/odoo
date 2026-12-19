// Pure port of the data_recycle.model._recycle_records selection plan.
// Source: odoo-old/addons/data_recycle/models/data_recycle_model.py
// (pinned 67611077d3ee):
//   DR_CREATE_STEP_AUTO / DR_CREATE_STEP_MANUAL :15-16
//   _recycle_records                           :143-181
// The searches, creates, unlinks, action_validate calls and commits stay in
// the caller.

/** Batch size for automatic mode, which validates each batch (:13-16). */
export const DR_CREATE_STEP_AUTO = 5000;

/** Batch size for the manual suggestions (:16). */
export const DR_CREATE_STEP_MANUAL = 50000;

export interface RecyclePlanSource {
  readonly recycleModelId: number;
  /** data_recycle.model.recycle_mode. */
  readonly recycleMode: string;
  /**
   * res_id of the existing data_recycle.record rows of the model, searched
   * with active_test=False (:123-127).
   */
  readonly existingResIds: readonly number[];
  /** Ids returned by the target model search of the rule domain (:141). */
  readonly matchingResIds: readonly number[];
}

export interface RecycleModelPlan {
  readonly recycleModelId: number;
  /** Existing recycle records whose record no longer matches (:148-154). */
  readonly idsToRemove: readonly number[];
  /** Matching records that have no recycle record yet (:156-159). */
  readonly resIdsToCreate: readonly number[];
  /** In automatic mode the existing and the created records are validated (:161-175). */
  readonly autoValidate: boolean;
}

/**
 * One plan per recycle model (:143-177). IdsToRemove is the set difference
 * existing - matching, kept in existing order for determinism (Odoo uses a
 * Python set); resIdsToCreate keeps the search order.
 */
export function planRecycleRecords(sources: readonly RecyclePlanSource[]): RecycleModelPlan[] {
  return sources.map((source) => {
    const existing = new Set(source.existingResIds);
    const matching = new Set(source.matchingResIds);
    return {
      recycleModelId: source.recycleModelId,
      idsToRemove: [...existing].filter((id) => !matching.has(id)),
      resIdsToCreate: source.matchingResIds.filter((id) => !existing.has(id)),
      autoValidate: source.recycleMode === 'automatic',
    };
  });
}
