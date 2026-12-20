/** Chart-template data of l10n_cl (accounts, taxes, groups, positions, depreciation models). */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, intOf, splitList, translations } from './values';

export async function readText(l10nDir: string, relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

export async function readCsv(l10nDir: string, relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(l10nDir, relPath)));
}

export interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** Odoo's CSV rows: a tax row opens a record, following rows without id continue it. */
export function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return res;
}

export interface AccountRow {
  xmlid: string;
  code: string | null;
  name: Record<string, string>;
  description: Record<string, string> | null;
  accountType: string;
  reconcile: boolean | null;
  nonTrade: boolean | null;
  depreciationModelXmlid: string | null;
  tagXmlids: readonly string[];
  taxXmlids: readonly string[];
}

export interface TaxGroupRow {
  xmlid: string;
  name: Record<string, string>;
  countryCode: string;
}

export interface RepartitionRow {
  repartitionType: string;
  documentType: string;
  tagNames: readonly string[];
  accountXmlid: string | null;
  factorPercent: string;
  useInTaxClosing: boolean | null;
}

export interface TaxRow {
  xmlid: string;
  name: Record<string, string>;
  description: Record<string, string> | null;
  invoiceLabel: Record<string, string> | null;
  amount: string | null;
  amountType: string;
  typeTaxUse: string;
  l10nClSiiCode: number | null;
  active: boolean | null;
  sequence: number | null;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: readonly string[];
  originalTaxXmlids: readonly string[];
  repartitionLines: readonly RepartitionRow[];
}

export interface FiscalPositionRow {
  xmlid: string;
  name: Record<string, string>;
  countryCode: string | null;
  accountMappings: readonly { sourceXmlid: string; destXmlid: string }[];
}

export interface DepreciationModelRow {
  xmlid: string;
  method: string;
  methodNumber: number | null;
  methodPeriod: number | null;
  methodProgressFactor: string | null;
}

function optionalTranslations(
  row: Record<string, string>,
  field: string,
): Record<string, string> | null {
  const value = translations(row, field);
  return Object.keys(value).length === 0 ? null : value;
}

export async function loadChartData(l10nDir: string): Promise<{
  accounts: AccountRow[];
  taxGroups: TaxGroupRow[];
  taxes: TaxRow[];
  fiscalPositions: FiscalPositionRow[];
  depreciationModels: DepreciationModelRow[];
}> {
  const accountRows = await readCsv(l10nDir, 'data/template/account.account-cl.csv');
  const groupRows = await readCsv(l10nDir, 'data/template/account.tax.group-cl.csv');
  const taxRows = await readCsv(l10nDir, 'data/template/account.tax-cl.csv');
  const fpRows = await readCsv(l10nDir, 'data/template/account.fiscal.position-cl.csv');
  const depRows = await readCsv(l10nDir, 'data/template/account.depreciation.model-cl.csv');

  const accounts: AccountRow[] = accountRows.map((r) => ({
    xmlid: r['id'] as string,
    code: r['code'] || null,
    name: translations(r, 'name'),
    description: optionalTranslations(r, 'description'),
    accountType: r['account_type'] ?? '',
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
    depreciationModelXmlid: r['depreciation_model_id'] || null,
    tagXmlids: splitList(r['tag_ids'] ?? '', ','),
    taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  }));

  const taxGroups: TaxGroupRow[] = groupRows.map((r) => ({
    xmlid: r['id'] as string,
    name: translations(r, 'name'),
    countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'CL',
  }));

  const parsedTaxes = parseTaxCsv(taxRows);
  const taxes: TaxRow[] = [...parsedTaxes.entries()].map(([xmlid, rec]) => {
    const top = rec.top;
    return {
      xmlid,
      name: translations(top, 'name'),
      description: optionalTranslations(top, 'description'),
      invoiceLabel: optionalTranslations(top, 'invoice_label'),
      amount: top['amount'] || null,
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      l10nClSiiCode: intOf(top['l10n_cl_sii_code'] ?? ''),
      active: boolOf(top['active'] ?? ''),
      sequence: intOf(top['sequence'] ?? ''),
      taxGroupXmlid: top['tax_group_id'] || null,
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      repartitionLines: rec.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        tagNames: splitList(line['tag_ids'] ?? '', '||'),
        accountXmlid: line['account_id'] || null,
        factorPercent: line['factor_percent'] ?? '100',
        useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      })),
    };
  });

  const fpById = new Map<
    string,
    FiscalPositionRow & { accountMappings: { sourceXmlid: string; destXmlid: string }[] }
  >();
  let lastFp = '';
  for (const r of fpRows) {
    if (r['id']) {
      lastFp = r['id'];
      fpById.set(lastFp, {
        xmlid: lastFp,
        name: translations(r, 'name'),
        countryCode: countryCodeOf(r['country_id'] ?? ''),
        accountMappings: [],
      });
    }
    const source = r['account_ids/account_src_id'];
    const dest = r['account_ids/account_dest_id'];
    if ((source || dest) && lastFp) {
      fpById.get(lastFp)?.accountMappings.push({ sourceXmlid: source, destXmlid: dest });
    }
  }

  const depreciationModels: DepreciationModelRow[] = depRows.map((r) => ({
    xmlid: r['id'] as string,
    method: r['method'] ?? '',
    methodNumber: intOf(r['method_number'] ?? ''),
    methodPeriod: intOf(r['method_period'] ?? ''),
    methodProgressFactor: r['method_progress_factor'] || null,
  }));

  return {
    accounts,
    taxGroups,
    taxes,
    fiscalPositions: [...fpById.values()],
    depreciationModels,
  };
}
