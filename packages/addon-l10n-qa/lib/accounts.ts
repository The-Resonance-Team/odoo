import { QA_ACCOUNTS, type QaAccountBundleRow } from './bundle';
import { QaTemplateError } from './errors';
import { QA_CODE_DIGITS } from './template';

/**
 * The bundle row for an xmlid, or a typed error when the bundle lacks it.
 * Odoo resolves xmlids through ir.model.data and raises on a missing ref
 * (chart_template.py:1273-1276); this is the pure equivalent.
 */
export function qaAccountRow(
  xmlid: string,
  rows: readonly QaAccountBundleRow[] = QA_ACCOUNTS,
): QaAccountBundleRow {
  const row = rows.find((r) => r.xmlid === xmlid);
  if (!row) {
    throw new QaTemplateError('unknown_account_xmlid', `unknown_account_xmlid: ${xmlid}`);
  }
  return row;
}

/**
 * The code Odoo loads for one account row, mirroring the two code_digits
 * normalizations (chart_template.py:462 and :548-553): an active account's
 * code is right-padded with zeroes to code_digits, while an inactive account
 * (typically a parent group, whose code may be a range) keeps its raw code to
 * avoid collisions. `<0{width}` on a string is a right pad with '0'.
 */
export function qaAccountCode(
  row: QaAccountBundleRow,
  codeDigits: number = Number(QA_CODE_DIGITS),
): string {
  return row.active === false ? row.code : row.code.padEnd(codeDigits, '0');
}

/**
 * The account's ancestors, immediate parent first, following parent_id
 * (account_account.py:134-142; parent_ids is the parent_path split at
 * :406-409). Throws rather than inventing a missing parent, and refuses a
 * parent cycle.
 */
export function qaAccountAncestors(
  xmlid: string,
  rows: readonly QaAccountBundleRow[] = QA_ACCOUNTS,
): readonly QaAccountBundleRow[] {
  const byXmlid = new Map(rows.map((r) => [r.xmlid, r]));
  const start = qaAccountRow(xmlid, rows);
  const ancestors: QaAccountBundleRow[] = [];
  const seen = new Set<string>([xmlid]);
  let parentXmlid = start.parentXmlid;
  while (parentXmlid !== null) {
    if (seen.has(parentXmlid)) {
      throw new QaTemplateError(
        'account_parent_cycle',
        `account_parent_cycle: ${xmlid} -> ${parentXmlid}`,
      );
    }
    const parent = byXmlid.get(parentXmlid);
    if (!parent) {
      throw new QaTemplateError(
        'dangling_account_parent',
        `dangling_account_parent: ${xmlid} -> ${parentXmlid}`,
      );
    }
    ancestors.push(parent);
    seen.add(parentXmlid);
    parentXmlid = parent.parentXmlid;
  }
  return ancestors;
}

/**
 * The account's root-first path including itself, the order a chart load must
 * create records in (a parent before its children). Equivalent to Odoo's
 * parent_path order (account_account.py:142, :406-409).
 */
export function qaAccountPath(
  xmlid: string,
  rows: readonly QaAccountBundleRow[] = QA_ACCOUNTS,
): readonly QaAccountBundleRow[] {
  return [...qaAccountAncestors(xmlid, rows)].reverse().concat(qaAccountRow(xmlid, rows));
}
