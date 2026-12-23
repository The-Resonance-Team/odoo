/**
 * Pure port of the Point-of-Sale part of
 * l10n_in_pos/models/account_move_line.py:7-41
 * (`account.move.line._get_l10n_in_gstr_section`).
 *
 * The superclass classification (`l10n_in`'s own
 * `_get_l10n_in_gstr_section`) is not ported: these functions take its result
 * and merge the POS closing and reversal lines into it, exactly like the
 * override. Recordsets and the `sudo()` reads are replaced by plain values.
 */

/** The GST sections the POS override can assign (account_move_line.py:13-25). */
export type GstrSection =
  | 'sale_eco_9_5'
  | 'sale_b2cs'
  | 'sale_nil_rated'
  | 'sale_exempt'
  | 'sale_non_gst_supplies'
  | 'sale_out_of_scope';

/**
 * `tax_tags_dict` as passed to `_get_l10n_in_gstr_section`: the tax tag ids
 * grouped by GST component. Odoo builds it with
 * `account.move.line._get_l10n_in_tax_tag_ids` (l10n_in models/account_move_line.py).
 */
export interface GstrTaxTagIds {
  readonly eco_9_5: number;
  readonly cgst: readonly number[];
  readonly sgst: readonly number[];
  readonly igst: readonly number[];
  readonly cess: readonly number[];
}

/** The line values `get_section` reads (account_move_line.py:13-25). */
export interface GstrSectionLine {
  /** `line.tax_tag_ids.ids`. */
  readonly taxTagIds: readonly number[];
  /** `tax.l10n_in_tax_type` for every `line.tax_ids`, in line order. */
  readonly taxTypes: readonly (string | null)[];
}

/**
 * `get_section` (account_move_line.py:13-25), in Odoo's priority order:
 * eco 9.5 tag, any GST tag, nil rated, exempt, non-GST, out of scope.
 */
export function gstrSectionForLine(line: GstrSectionLine, tags: GstrTaxTagIds): GstrSection {
  const taxTags = line.taxTagIds;
  if (taxTags.includes(tags.eco_9_5)) {
    return 'sale_eco_9_5';
  }
  const allGstTags = [...tags.cgst, ...tags.sgst, ...tags.igst, ...tags.cess];
  if (allGstTags.some((tag) => taxTags.includes(tag))) {
    return 'sale_b2cs';
  }
  if (line.taxTypes.some((type) => type === 'nil_rated')) {
    return 'sale_nil_rated';
  }
  if (line.taxTypes.some((type) => type === 'exempt')) {
    return 'sale_exempt';
  }
  if (line.taxTypes.some((type) => type === 'non_gst')) {
    return 'sale_non_gst_supplies';
  }
  return 'sale_out_of_scope';
}

/**
 * The line values of the `in_pos_closing_and_reversed_lines` filter
 * (account_move_line.py:27-32): an Indian journal entry's product or tax line
 * belonging to a POS session or a reversed POS order.
 */
export interface PosClosingMoveLine {
  /** `move_id.country_code`. */
  readonly countryCode: string | null;
  /** `move_id.move_type`. */
  readonly moveType: string;
  /** `line.display_type`. */
  readonly displayType: string;
  /** `bool(move_id.sudo().pos_session_ids)`. */
  readonly hasPosSession: boolean;
  /** `bool(move_id.sudo().reversed_pos_order_id)`. */
  readonly hasReversedPosOrder: boolean;
}

/** The filter predicate of account_move_line.py:27-32. */
export function isPosClosingOrReversalLine(line: PosClosingMoveLine): boolean {
  return (
    line.countryCode === 'IN' &&
    line.moveType === 'entry' &&
    (line.displayType === 'product' || line.displayType === 'tax') &&
    (line.hasPosSession || line.hasReversedPosOrder)
  );
}

function union<T>(first: readonly T[], second: readonly T[]): T[] {
  const merged = [...first];
  for (const item of second) {
    if (!merged.includes(item)) {
      merged.push(item);
    }
  }
  return merged;
}

/**
 * The whole override (account_move_line.py:8-41): group the POS closing and
 * reversal lines by section and union each group into the superclass result.
 * Odoo unions recordsets (deduplicated by id, existing entries first); here
 * the same order and deduplication apply to array items by identity.
 *
 * When no line matches the filter Odoo returns `result` untouched; this port
 * returns an equal copy with the same contents.
 */
export function addPosGstrSections<T>(
  result: Readonly<Record<string, readonly T[]>>,
  lines: readonly (T & PosClosingMoveLine & GstrSectionLine)[],
  tags: GstrTaxTagIds,
): Record<string, readonly T[]> {
  const merged: Record<string, readonly T[]> = { ...result };
  for (const line of lines) {
    if (!isPosClosingOrReversalLine(line)) {
      continue;
    }
    const section = gstrSectionForLine(line, tags);
    merged[section] = union(merged[section] ?? [], [line]);
  }
  return merged;
}
