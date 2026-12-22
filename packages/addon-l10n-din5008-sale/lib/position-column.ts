// Pure port of the DIN 5008 sale position column.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:106-131
// (Odoo 20), over the named cells of
// odoo-old/addons/sale/report/ir_actions_report_templates.xml. The company flag
// is l10n_din5008's `has_position_column`; the table markup stays in the
// caller.

/** The header cell text (din5008_sale_templates.xml:109). */
export const POSITION_COLUMN_LABEL = 'Position';

export interface PositionColumnPlan {
  /** The "Position" header renders before the description header (:107-111). */
  readonly showPositionHeader: boolean;
  /** The empty cell after the section name keeps the sections aligned (:112-117). */
  readonly showSectionFiller: boolean;
  /** The section summary name spans two columns when the position column exists (:118-120). */
  readonly sectionGroupColspan: 1 | 2;
  /** Product lines are numbered from 1 (:121-131). */
  readonly numberedLines: boolean;
}

/**
 * The decisions of the position-column block
 * (din5008_sale_templates.xml:106-131): every branch tests
 * `doc.company_id.has_position_column`, a company boolean whose unset value
 * is false.
 */
export function positionColumnPlan(
  hasPositionColumn: boolean | null | undefined,
): PositionColumnPlan {
  const enabled = Boolean(hasPositionColumn);
  return {
    showPositionHeader: enabled,
    showSectionFiller: enabled,
    sectionGroupColspan: enabled ? 2 : 1,
    numberedLines: enabled,
  };
}

/**
 * The `line_number` values of the product rows: QWeb initializes it to 1
 * before the table body and increments it after each product line, so the nth
 * product line renders n (:121-131). Sections do not consume a number.
 */
export function positionLineNumbers(lineCount: number): number[] {
  if (lineCount <= 0) {
    return [];
  }
  return Array.from({ length: lineCount }, (_, index) => index + 1);
}
