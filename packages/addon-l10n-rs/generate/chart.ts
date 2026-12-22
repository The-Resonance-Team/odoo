/**
 * Chart data of l10n_rs, parsed from the template CSVs the way
 * account.chart.template._parse_csv does
 * (odoo-old/addons/account/models/chart_template.py:1347-1400): a row with an
 * id starts a record, a row without one continues the previous record, and
 * each slash path on a row creates one sub-record.
 */
import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, textPair, type TextPair } from './values';

export interface AccountBundleRow {
  xmlid: string;
  name: TextPair;
  code: string;
  accountType: string;
  tagXmlids: readonly string[];
  reconcile: boolean | null;
  nonTrade: boolean | null;
  /** The RS account CSV has no parent_id column, so this is always null. */
  parentXmlid: string | null;
}

export interface TaxGroupBundleRow {
  xmlid: string;
  name: TextPair;
  countryCode: string | null;
}

export interface RepartitionBundleRow {
  repartitionType: string;
  documentType: string;
  factorPercent: string;
  tagNames: readonly string[];
  accountXmlid: string | null;
}

export interface TaxBundleRow {
  xmlid: string;
  sequence: number;
  name: TextPair;
  description: TextPair;
  invoiceLabel: TextPair;
  amount: string | null;
  amountType: string;
  typeTaxUse: string;
  active: boolean | null;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: readonly string[];
  originalTaxXmlids: readonly string[];
  repartitionLines: readonly RepartitionBundleRow[];
}

export interface FiscalPositionAccountMapping {
  sourceAccountXmlid: string;
  destinationAccountXmlid: string;
}

export interface FiscalPositionBundleRow {
  xmlid: string;
  sequence: number;
  name: TextPair;
  autoApply: boolean | null;
  countryCode: string | null;
  accountMappings: readonly FiscalPositionAccountMapping[];
}

export interface ChartData {
  accounts: readonly AccountBundleRow[];
  taxGroups: readonly TaxGroupBundleRow[];
  taxes: readonly TaxBundleRow[];
  fiscalPositions: readonly FiscalPositionBundleRow[];
}

interface RawTax {
  top: Record<string, string>;
  translations: Record<string, string>;
  repartition: Record<string, string>[];
}

function pairOf(base: string, translations: Record<string, string>, field: string): TextPair {
  return textPair(base, translations[`${field}@sr@latin`] ?? '');
}

function parseTaxes(rows: readonly Record<string, string>[]): readonly TaxBundleRow[] {
  const records = new Map<string, RawTax>();
  let lastId = '';
  for (const row of rows) {
    if (row.id) {
      lastId = row.id;
      if (!records.has(lastId)) records.set(lastId, { top: {}, translations: {}, repartition: [] });
      const rec = records.get(lastId) as RawTax;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value) continue;
        if (key.includes('@')) rec.translations[key] = value;
        else if (!key.includes('/')) rec.top[key] = value;
      }
    }
    if (!lastId) continue;
    const rec = records.get(lastId) as RawTax;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1] as Record<string, string>;
      line[fname] = value;
    }
  }
  return [...records.entries()].map(([xmlid, rec]) => {
    const top = rec.top;
    return {
      xmlid,
      sequence: Number(top.sequence ?? '0'),
      name: pairOf(top.name ?? '', rec.translations, 'name'),
      description: pairOf(top.description ?? '', rec.translations, 'description'),
      invoiceLabel: pairOf(top.invoice_label ?? '', rec.translations, 'invoice_label'),
      amount: top.amount ? top.amount : null,
      amountType: top.amount_type || 'percent',
      typeTaxUse: top.type_tax_use ?? '',
      active: boolOf(top.active ?? ''),
      taxGroupXmlid: top.tax_group_id || null,
      fiscalPositionXmlids: splitList(top.fiscal_position_ids ?? '', ','),
      originalTaxXmlids: splitList(top.original_tax_ids ?? '', ','),
      repartitionLines: rec.repartition.map((line) => ({
        repartitionType: line.repartition_type ?? '',
        documentType: line.document_type ?? '',
        factorPercent: line.factor_percent ?? '100',
        tagNames: splitList(line.tag_ids ?? '', '||'),
        accountXmlid: line.account_id || null,
      })),
    };
  });
}

function parseFiscalPositions(
  rows: readonly Record<string, string>[],
): readonly FiscalPositionBundleRow[] {
  const positions: {
    xmlid: string;
    sequence: number;
    name: TextPair;
    autoApply: boolean | null;
    countryCode: string | null;
    accountMappings: FiscalPositionAccountMapping[];
  }[] = [];
  for (const row of rows) {
    if (row.id) {
      positions.push({
        xmlid: row.id,
        sequence: Number(row.sequence ?? '0'),
        name: pairOf(row.name ?? '', row, 'name'),
        autoApply: boolOf(row.auto_apply ?? ''),
        countryCode: countryCodeOf(row.country_id ?? ''),
        accountMappings: [],
      });
    }
    const last = positions[positions.length - 1];
    if (!last) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        last.accountMappings.push({ sourceAccountXmlid: '', destinationAccountXmlid: '' });
      }
      const mapping = last.accountMappings[last.accountMappings.length - 1] as {
        sourceAccountXmlid: string;
        destinationAccountXmlid: string;
      };
      if (fname === 'account_src_id') mapping.sourceAccountXmlid = value;
      if (fname === 'account_dest_id') mapping.destinationAccountXmlid = value;
    }
  }
  return positions;
}

export function buildChart(read: (relPath: string) => string): ChartData {
  const accountRows = toObjects(parseCsv(read('data/template/account.account-rs.csv')));
  const groupRows = toObjects(parseCsv(read('data/template/account.tax.group-rs.csv')));
  const taxRows = toObjects(parseCsv(read('data/template/account.tax-rs.csv')));
  const positionRows = toObjects(parseCsv(read('data/template/account.fiscal.position-rs.csv')));

  const accounts: AccountBundleRow[] = accountRows.map((r) => ({
    xmlid: r.id ?? '',
    name: pairOf(r.name ?? '', r, 'name'),
    code: r.code ?? '',
    accountType: r.account_type ?? '',
    tagXmlids: splitList(r.tag_ids ?? '', ','),
    reconcile: boolOf(r.reconcile ?? ''),
    nonTrade: boolOf(r.non_trade ?? ''),
    parentXmlid: r.parent_id || null,
  }));
  const taxGroups: TaxGroupBundleRow[] = groupRows.map((r) => ({
    xmlid: r.id ?? '',
    name: pairOf(r.name ?? '', r, 'name'),
    countryCode: countryCodeOf(r.country_id ?? ''),
  }));
  return {
    accounts,
    taxGroups,
    taxes: parseTaxes(taxRows),
    fiscalPositions: parseFiscalPositions(positionRows),
  };
}
