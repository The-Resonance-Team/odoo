/**
 * CSV readers for the Dutch chart bundle.
 *
 * Mirrors account.chart.template._parse_csv
 * (odoo-old/addons/account/models/chart_template.py:1346-1400): the first row
 * of a tax or fiscal position carries the record fields, following rows with
 * an empty `id` add one2many entries, and empty cells are skipped.
 */
import type {
  NlAccountBundleRow,
  NlFiscalPositionAccountMapping,
  NlFiscalPositionBundleRow,
  NlRepartitionBundleRow,
  NlTaxBundleRow,
  NlTaxGroupBundleRow,
} from '../lib/types';
import { boolOf, countryCodeOf, intOf, splitList, translated } from './values';

export function parseAccounts(rows: Record<string, string>[]): NlAccountBundleRow[] {
  return rows.map((row) => ({
    key: row['id'] ?? '',
    name: translated(row, 'name'),
    code: row['code'] || null,
    accountType: row['account_type'] ?? '',
    tagXmlids: splitList(row['tag_ids'] ?? '', ','),
    reconcile: boolOf(row['reconcile']),
    nonTrade: boolOf(row['non_trade']),
  }));
}

export function parseTaxGroups(rows: Record<string, string>[]): NlTaxGroupBundleRow[] {
  return rows.map((row) => {
    const countryCode = countryCodeOf(row['country_id']);
    if (!countryCode) throw new Error(`tax group ${row['id'] ?? ''} has no country`);
    return { key: row['id'] ?? '', name: translated(row, 'name'), countryCode };
  });
}

/** account.account.internal_group is the account_type before the first underscore. */
function internalGroup(accountType: string): string {
  return accountType.split('_')[0] ?? '';
}

function parseRepartition(
  line: Record<string, string>,
  accountTypeByKey: ReadonlyMap<string, string>,
  taxKey: string,
): NlRepartitionBundleRow {
  const repartitionType = line['repartition_type'] ?? '';
  const accountKey = line['account_id'] || null;
  let useInTaxClosing = false;
  if (repartitionType === 'tax' && accountKey) {
    const accountType = accountTypeByKey.get(accountKey);
    if (accountType === undefined) {
      throw new Error(`tax ${taxKey} references unknown account ${accountKey}`);
    }
    // _compute_use_in_tax_closing (account_tax.py:5256-5262).
    useInTaxClosing = !['income', 'expense'].includes(internalGroup(accountType));
  }
  return {
    repartitionType,
    documentType: line['document_type'] ?? '',
    tagNames: splitList(line['tag_ids'] ?? '', '||'),
    accountKey,
    factorPercent: line['factor_percent'] || '100',
    useInTaxClosing,
  };
}

export function parseTaxes(
  rows: Record<string, string>[],
  accountTypeByKey: ReadonlyMap<string, string>,
): NlTaxBundleRow[] {
  interface ParsedTax {
    top: Record<string, string>;
    repartition: Record<string, string>[];
  }
  const parsed = new Map<string, ParsedTax>();
  const order: string[] = [];
  let lastKey = '';
  for (const row of rows) {
    if (row['id']) {
      lastKey = row['id'];
      order.push(lastKey);
      parsed.set(lastKey, { top: {}, repartition: [] });
      const record = parsed.get(lastKey);
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        if (record) record.top[key] = value;
      }
    }
    const record = parsed.get(lastKey);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return order.map((key) => {
    const record = parsed.get(key);
    if (!record) throw new Error(`internal: missing tax ${key}`);
    const top = record.top;
    return {
      key,
      sequence: intOf(top['sequence']),
      name: translated(top, 'name'),
      description: translated(top, 'description'),
      invoiceLabel: translated(top, 'invoice_label'),
      amount: top['amount'] || null,
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      taxGroupKey: top['tax_group_id'] || null,
      fiscalPositionKeys: splitList(top['fiscal_position_ids'] ?? '', ','),
      originalTaxKeys: splitList(top['original_tax_ids'] ?? '', ','),
      invoiceLegalNotes: top['invoice_legal_notes'] || null,
      ublCiiTaxCategoryCode: top['ubl_cii_tax_category_code'] || null,
      ublCiiTaxExemptionReasonCode: top['ubl_cii_tax_exemption_reason_code'] || null,
      repartitionLines: record.repartition.map((line) =>
        parseRepartition(line, accountTypeByKey, key),
      ),
    };
  });
}

export function parseFiscalPositions(rows: Record<string, string>[]): NlFiscalPositionBundleRow[] {
  interface Pending {
    row: Omit<NlFiscalPositionBundleRow, 'accountMappings'>;
    mappings: NlFiscalPositionAccountMapping[];
  }
  const pending: Pending[] = [];
  let current: Pending | null = null;
  for (const row of rows) {
    if (row['id']) {
      current = {
        row: {
          key: row['id'],
          sequence: intOf(row['sequence']) ?? 0,
          name: translated(row, 'name'),
          autoApply: boolOf(row['auto_apply']) ?? false,
          vatRequired: boolOf(row['vat_required']) ?? false,
          countryKey: row['country_id'] || null,
          countryGroupXmlid: row['country_group_id'] || null,
        },
        mappings: [],
      };
      pending.push(current);
    }
    if (!current) continue;
    const srcKey = row['account_ids/account_src_id'];
    const destKey = row['account_ids/account_dest_id'];
    if (srcKey && destKey) current.mappings.push({ srcKey, destKey });
  }
  return pending.map((entry) => ({ ...entry.row, accountMappings: entry.mappings }));
}
