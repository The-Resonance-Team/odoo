/**
 * Pure port of the POS session plans of l10n_in_pos/models/pos_session.py:
 * the GST-session tagging decision (:53-61) and the reversal command HSN copy
 * (:30-51). The actual ORM searches, writes and tag assignment are not ported.
 */

/** A POS session with the fields `_validate_session_accounting` reads (pos_session.py:55-58). */
export interface GstSessionInput {
  readonly id: number;
  /** `company_id.l10n_in_gst_registration_type`; empty string is Odoo's False. */
  readonly gstRegistrationType: string | null;
  /** `sale_move_ids.ids`. */
  readonly saleMoveIds: readonly number[];
  /** `refund_move_ids.ids`. */
  readonly refundMoveIds: readonly number[];
}

/** Which sessions and journal items the GSTR section assignment applies to. */
export interface GstSessionTagPlan {
  /** Sessions with a GST registration type and at least one sale or refund move. */
  readonly gstSessionIds: readonly number[];
  /** `sale_move_ids | refund_move_ids` of those sessions, sale moves first, deduplicated. */
  readonly moveIds: readonly number[];
}

/**
 * The selection of `_validate_session_accounting` (pos_session.py:53-61):
 * GST sessions are filtered, then their sale and refund moves are unioned
 * (Odoo recordset union keeps order and deduplicates). The tag assignment
 * itself (`_set_l10n_in_gstr_section`) is out of scope.
 */
export function gstSessionTagPlan(sessions: readonly GstSessionInput[]): GstSessionTagPlan {
  const gstSessions = sessions.filter(
    (session) =>
      Boolean(session.gstRegistrationType) &&
      (session.saleMoveIds.length > 0 || session.refundMoveIds.length > 0),
  );
  // Odoo unions the whole sale recordset first, then the whole refund one.
  const saleMoveIds: number[] = [];
  const refundMoveIds: number[] = [];
  for (const session of gstSessions) {
    for (const id of session.saleMoveIds) {
      if (!saleMoveIds.includes(id)) {
        saleMoveIds.push(id);
      }
    }
    for (const id of session.refundMoveIds) {
      if (!refundMoveIds.includes(id)) {
        refundMoveIds.push(id);
      }
    }
  }
  const moveIds = [...saleMoveIds];
  for (const id of refundMoveIds) {
    if (!moveIds.includes(id)) {
      moveIds.push(id);
    }
  }
  return { gstSessionIds: gstSessions.map((session) => session.id), moveIds };
}

/** One `tax_ids` command, as `vals['tax_ids'][0][2]` reads it: `(6, 0, ids)`. */
export type TaxIdsCommand = readonly [number, number, readonly number[]];

/** The move-line values a reversal command carries (pos_session.py:41-49). */
export interface ReversalVals {
  readonly account_id: number;
  readonly product_id?: number | null;
  readonly tax_ids: readonly TaxIdsCommand[];
  readonly l10n_in_hsn_code?: string | null;
  readonly product_uom_id?: number | null;
  readonly [field: string]: unknown;
}

/** An Odoo `Command.create(vals)` tuple: `(0, 0, vals)`. */
export type ReversalCommand = readonly [number, number, ReversalVals];

/** A closing-entry line the reversal commands are matched against (pos_session.py:37-46). */
export interface ClosingMoveLine {
  readonly displayType: string;
  readonly accountId: number;
  readonly productId: number | null;
  readonly taxIds: readonly number[];
  readonly l10nInHsnCode: string | null;
  readonly productUomId: number | null;
}

function sameIdSet(left: readonly number[], right: readonly number[]): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (leftSet.size !== rightSet.size) {
    return false;
  }
  for (const id of leftSet) {
    if (!rightSet.has(id)) {
      return false;
    }
  }
  return true;
}

/**
 * `_prepare_account_move_line_commands_for_reversal`
 * (l10n_in_pos/models/pos_session.py:30-51): with a GST registration type,
 * match every command with the closing entry's product line by account,
 * product and tax set, then copy that line's HSN code and UoM id into it.
 * Odoo mutates the command values; this port returns new commands.
 */
export function attachHsnToReversalCommands(
  commands: readonly ReversalCommand[],
  moveLines: readonly ClosingMoveLine[],
  gstRegistrationType: string | null,
): readonly ReversalCommand[] {
  if (!gstRegistrationType) {
    return commands;
  }
  const productLines = moveLines.filter((line) => line.displayType === 'product');
  return commands.map((command) => {
    const vals = command[2];
    const commandTaxIds = vals.tax_ids[0]?.[2] ?? [];
    const line = productLines.find(
      (candidate) =>
        candidate.accountId === vals.account_id &&
        (candidate.productId || false) === (vals.product_id || false) &&
        sameIdSet(candidate.taxIds, commandTaxIds),
    );
    if (!line) {
      return command;
    }
    return [
      command[0],
      command[1],
      {
        ...vals,
        l10n_in_hsn_code: line.l10nInHsnCode,
        product_uom_id: line.productUomId,
      },
    ] as const;
  });
}
