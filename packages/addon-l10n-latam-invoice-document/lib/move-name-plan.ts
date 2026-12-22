/** One move as `_compute_name` reads it (account_move.py:65-81). */
export interface MoveNameFacts {
  readonly id: number;
  readonly useDocuments: boolean;
  readonly documentTypeId: number | null;
  readonly manualDocumentNumber: boolean;
  readonly name: string | null;
}

/** What `_compute_name` decides: which names to clear and how to group the rest. */
export interface MoveNamePlan {
  /** Moves whose name is set to False before anything else. */
  readonly resetNameIds: readonly number[];
  /**
   * The remaining moves grouped by document type id (null for no type), in
   * first-seen order. Odoo groups because the base compute applies the first
   * record's name prefix to the whole recordset.
   */
  readonly groupsByDocumentType: ReadonlyMap<number | null, readonly number[]>;
}

/**
 * `_compute_name` (account_move.py:65-81): documents moves without a document
 * type always lose their name, manual-number moves lose it only when empty,
 * and both are excluded from the groups handed to the base compute.
 */
export function computeMoveNamePlan(moves: readonly MoveNameFacts[]): MoveNamePlan {
  const withoutDocumentType = moves.filter(
    (move) => move.useDocuments && move.documentTypeId === null,
  );
  const manualDocuments = moves.filter((move) => move.useDocuments && move.manualDocumentNumber);
  // Odoo's recordset union deduplicates: a manual move without a type is in
  // both filters but resets once.
  const resetNameIds = [
    ...new Set([
      ...withoutDocumentType.map((move) => move.id),
      ...manualDocuments.filter((move) => !move.name).map((move) => move.id),
    ]),
  ];
  const excluded = new Set([...withoutDocumentType, ...manualDocuments].map((move) => move.id));
  const groupsByDocumentType = new Map<number | null, number[]>();
  for (const move of moves) {
    if (excluded.has(move.id)) {
      continue;
    }
    const group = groupsByDocumentType.get(move.documentTypeId) ?? [];
    group.push(move.id);
    groupsByDocumentType.set(move.documentTypeId, group);
  }
  return { resetNameIds, groupsByDocumentType };
}
