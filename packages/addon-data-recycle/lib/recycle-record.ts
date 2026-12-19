// Pure port of data_recycle.record computes and validation grouping.
// Source: odoo-old/addons/data_recycle/models/data_recycle_record.py
// (pinned 67611077d3ee):
//   _get_company_id      :23-28
//   _compute_name        :30-38
//   _compute_company_id  :40-48
//   _original_records    :50-64
//   action_validate      :66-84
// The browse, exists, sudo, archive, unlink and the write stay in the caller.

export interface RecycleRecordRef {
  readonly resModelName?: string | null;
  readonly resId: number;
}

export interface RecycleOriginalRecord {
  readonly model: string;
  readonly id: number;
  /** display_name of the original record. */
  readonly displayName?: string | null;
  readonly companyId?: number | null;
  /** Whether the original model has a company_id field. */
  readonly hasCompanyField?: boolean;
}

function originalRecordKey(model: string, id: number): string {
  // Odoo action_validate keys with '%s_%s' % (model, id) (:70-72); the id is an
  // integer, so the last underscore always separates it from the model name.
  return `${model}_${id}`;
}

function indexOriginalRecords(
  originals: Iterable<RecycleOriginalRecord>,
): Map<string, RecycleOriginalRecord> {
  const index = new Map<string, RecycleOriginalRecord>();
  for (const original of originals) {
    // A dict comprehension keeps the last duplicate key.
    index.set(originalRecordKey(original.model, original.id), original);
  }
  return index;
}

/**
 * The grouping of _original_records (:50-64): records without a model are
 * skipped, ids are appended per model in input order (duplicates included).
 */
export function groupRecordIdsByModel(records: Iterable<RecycleRecordRef>): Map<string, number[]> {
  const grouped = new Map<string, number[]>();
  for (const record of records) {
    if (!record.resModelName) {
      continue;
    }
    const ids = grouped.get(record.resModelName) ?? [];
    ids.push(record.resId);
    grouped.set(record.resModelName, ids);
  }
  return grouped;
}

/** _compute_name (:30-38): the original display name, or a deleted marker. */
export function computeRecycleRecordName(
  record: RecycleRecordRef,
  originals: Iterable<RecycleOriginalRecord>,
): string {
  const original = indexOriginalRecords(originals).get(
    originalRecordKey(record.resModelName ?? '', record.resId),
  );
  if (original) {
    return original.displayName || 'Undefined Name';
  }
  return '**Record Deleted**';
}

export interface RecycleCompanyInput {
  readonly hasCompanyField: boolean;
  readonly companyId?: number | null;
}

/** _get_company_id (:23-28): the record company, or an empty company. */
export function getRecycleRecordCompanyId(input: RecycleCompanyInput): number | null {
  return input.hasCompanyField ? (input.companyId ?? null) : null;
}

/** _compute_company_id (:40-48): the original's company, else an empty company. */
export function computeRecycleRecordCompanyId(
  record: RecycleRecordRef,
  originals: Iterable<RecycleOriginalRecord>,
): number | null {
  const original = indexOriginalRecords(originals).get(
    originalRecordKey(record.resModelName ?? '', record.resId),
  );
  if (!original) {
    return null;
  }
  return getRecycleRecordCompanyId({
    hasCompanyField: original.hasCompanyField ?? false,
    companyId: original.companyId,
  });
}

export interface RecycleValidationPlan {
  /** Original record ids per model to archive, in record order (:76-77). */
  readonly archive: ReadonlyMap<string, readonly number[]>;
  /** Original record ids per model to unlink, in record order (:78-79). */
  readonly unlink: ReadonlyMap<string, readonly number[]>;
  /** Suggestions consumed by the action, including deleted originals (:73, :84). */
  readonly doneCount: number;
}

/**
 * The selection of action_validate (:66-84): a suggestion with a live
 * original is archived or unlinked according to its rule action; suggestions
 * whose original is gone are only consumed. Odoo browses the collected ids and
 * then unlinks every processed suggestion; both stay in the caller.
 */
export function planRecycleValidation(
  records: Iterable<RecycleRecordRef & { readonly recycleAction?: string | null }>,
  originals: Iterable<RecycleOriginalRecord>,
): RecycleValidationPlan {
  const index = indexOriginalRecords(originals);
  const archive = new Map<string, number[]>();
  const unlink = new Map<string, number[]>();
  let doneCount = 0;
  const collect = (groups: Map<string, number[]>, model: string, id: number): void => {
    const ids = groups.get(model) ?? [];
    ids.push(id);
    groups.set(model, ids);
  };
  for (const record of records) {
    doneCount += 1;
    const original = index.get(originalRecordKey(record.resModelName ?? '', record.resId));
    if (!original) {
      continue;
    }
    if (record.recycleAction === 'archive') {
      collect(archive, original.model, original.id);
    } else if (record.recycleAction === 'unlink') {
      collect(unlink, original.model, original.id);
    }
  }
  return { archive, unlink, doneCount };
}
