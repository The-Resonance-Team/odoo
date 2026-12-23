/**
 * Pure port of l10n_in_pos/models/pos_order.py:7-38 (pos.order) and
 * models/pos_order_line.py:27-34 (pos.order.line base lines).
 *
 * These methods copy Indian GST fields between plain dicts and records; the
 * ORM records are replaced by the values they read. Output dicts keep Odoo's
 * snake_case keys because the caller stores them on move lines.
 */

/** A POS grouping key or move-line value dict. Odoo's is a mappingproxy for the base key. */
export type PosValueDict = Readonly<Record<string, unknown>>;

/** `dict.get(key, '')`: the default applies only when the key is absent, not when it is null. */
function dictGet(values: PosValueDict, key: string, fallback: unknown): unknown {
  return Object.hasOwn(values, key) ? values[key] : fallback;
}

/**
 * `pos.order._grouping_function` (pos_order.py:7-13): with a GST registration
 * type the grouping key also carries the line's HSN code and UoM id. The base
 * key is immutable in Odoo, hence the copy.
 */
export function groupingFunction(
  base: PosValueDict,
  line: PosValueDict,
  gstRegistrationType: string | null,
): PosValueDict {
  if (!gstRegistrationType) {
    return base;
  }
  return {
    ...base,
    l10n_in_hsn_code: dictGet(line, 'l10n_in_hsn_code', ''),
    product_uom_id: dictGet(line, 'product_uom_id', ''),
  };
}

/** The base-line values the move-line builder reads (pos_order.py:33-38). */
export interface HsnBaseLineValues {
  /** `l10n_in_hsn_code`; absent means Odoo's `''` default. */
  readonly l10nInHsnCode?: string | null;
  /** `product_uom_id.id`; Odoo dereferences it and fails when absent. */
  readonly productUomId?: number | null;
}

/**
 * `pos.order._prepare_move_line_vals_from_base_line` (pos_order.py:33-38):
 * with a GST registration type, copy the HSN code and UoM id onto the move
 * line values. The recordset `.id` of the UoM is read from `productUomId`.
 */
export function moveLineValsFromBaseLine(
  baseValues: PosValueDict,
  baseLine: HsnBaseLineValues,
  gstRegistrationType: string | null,
): PosValueDict {
  if (!gstRegistrationType) {
    return baseValues;
  }
  return {
    ...baseValues,
    l10n_in_hsn_code: baseLine.l10nInHsnCode === undefined ? '' : baseLine.l10nInHsnCode,
    product_uom_id: baseLine.productUomId ?? null,
  };
}

/** A POS order line reference as the metadata carries it (pos_order.py:27-29). */
export interface PosLineRef {
  readonly l10nInHsnCode: string | null;
  readonly productUomId: number | null;
}

/** One entry of `_prepare_account_move_line_data(aggregate=False)` (pos_order.py:20-29). */
export interface PosMoveLineData {
  readonly 'account.move.line': Record<string, unknown>;
  readonly metadata: { readonly line: PosLineRef | null } | null;
}

/**
 * The non-aggregated branch of `pos.order._prepare_account_move_line_data`
 * (pos_order.py:15-31): with a GST registration type, copy the HSN code and
 * UoM id of the metadata's POS line onto each move-line dict. The aggregated
 * branch is unchanged and is the caller's.
 *
 * Odoo mutates the dicts in place; this port returns new entries and leaves
 * the input untouched.
 */
export function prepareAccountMoveLineData<T extends PosMoveLineData>(
  lines: readonly T[],
  gstRegistrationType: string | null,
): readonly T[] {
  if (!gstRegistrationType) {
    return lines;
  }
  return lines.map((entry) => {
    const posLine = entry.metadata?.line;
    if (!posLine) {
      return entry;
    }
    return {
      ...entry,
      'account.move.line': {
        ...entry['account.move.line'],
        l10n_in_hsn_code: posLine.l10nInHsnCode,
        product_uom_id: posLine.productUomId,
      },
    };
  });
}

/** A POS order line's values for the base-line preparation (pos_order_line.py:27-34). */
export interface PosOrderLineHsn {
  readonly l10nInHsnCode: string | null;
}

/**
 * `pos.order.line._prepare_base_lines_for_taxes_computation`
 * (pos_order_line.py:27-34): with a GST registration type, copy each POS
 * line's HSN code onto the base line at the same index. Returns new base
 * lines; the input is not modified.
 */
export function prepareBaseLinesWithHsn<T extends Record<string, unknown>>(
  baseLines: readonly T[],
  lines: readonly PosOrderLineHsn[],
  gstRegistrationType: string | null,
): readonly (T & { l10n_in_hsn_code?: string | null })[] {
  if (!gstRegistrationType) {
    return baseLines;
  }
  return baseLines.map((baseLine, index) => {
    const line = lines[index];
    return line ? { ...baseLine, l10n_in_hsn_code: line.l10nInHsnCode } : baseLine;
  });
}
