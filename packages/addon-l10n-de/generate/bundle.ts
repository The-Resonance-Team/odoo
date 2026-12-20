/**
 * One-off generator for the German (l10n_de) chart/tax deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_de template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-de/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_de/data/template/account.account-de_skr03.csv
 *   addons/l10n_de/data/template/account.account-de_skr04.csv
 *   addons/l10n_de/data/template/account.tax-de_skr03.csv
 *   addons/l10n_de/data/template/account.tax-de_skr04.csv
 *   addons/l10n_de/data/template/account.tax.group-de_skr03.csv
 *   addons/l10n_de/data/template/account.tax.group-de_skr04.csv
 *   addons/l10n_de/data/template/account.fiscal.position-de_skr03.csv
 *   addons/l10n_de/data/template/account.fiscal.position-de_skr04.csv
 *   addons/l10n_de/data/template/account.depreciation.model-de_skr03.csv
 *   addons/l10n_de/data/template/account.depreciation.model-de_skr04.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1398): empty values are
 * skipped, one2many/many2many columns are grouped by their path prefix, and a
 * many2many string value is later split on ',' into Command.set
 * (chart_template.py:654-657). The generator asserts every expected count and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseFiscalPositionCsv, parseTaxCsv } from './parsers';
import { boolOf, countryCodeOf, intOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_de');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TEMPLATES = ['de_skr03', 'de_skr04'] as const;

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

const sources = await Promise.all(
  TEMPLATES.map(async (template) => {
    const suffix = template;
    return {
      template,
      accountRows: await readCsv(`data/template/account.account-${suffix}.csv`),
      taxRows: await readCsv(`data/template/account.tax-${suffix}.csv`),
      groupRows: await readCsv(`data/template/account.tax.group-${suffix}.csv`),
      fpRows: await readCsv(`data/template/account.fiscal.position-${suffix}.csv`),
      depreciationRows: await readCsv(`data/template/account.depreciation.model-${suffix}.csv`),
    };
  }),
);

const templateBundles: Record<string, unknown> = {};
const summary: Record<string, unknown> = {};

for (const { template, accountRows, taxRows, groupRows, fpRows, depreciationRows } of sources) {
  const parsedTaxes = parseTaxCsv(taxRows);
  const parsedFps = parseFiscalPositionCsv(fpRows);
  const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

  const accounts = accountRows.map((r) => ({
    xmlid: r['id'] ?? '',
    code: r['code'] || null,
    name: translated(r['name'] ?? '', r['name@de'] ?? ''),
    tagXmlids: splitList(r['tag_ids'] ?? '', ','),
    accountType: r['account_type'] ?? '',
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
    taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  }));

  const taxes = taxXmlids.map((xmlid) => {
    const rec = parsedTaxes.get(xmlid);
    if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
    const top = rec.top;
    return {
      xmlid,
      sequence: intOf(top['sequence'] ?? '', 10),
      name: translated(top['name'] ?? '', ''),
      description: top['description']
        ? translated(top['description'], top['description@de'] ?? '')
        : null,
      invoiceLabel: top['invoice_label']
        ? translated(top['invoice_label'], top['invoice_label@de'] ?? '')
        : null,
      amountType: top['amount_type'] || 'percent',
      amount: top['amount'] ?? null,
      typeTaxUse: top['type_tax_use'] ?? '',
      active: boolOf(top['active'] ?? '') ?? true,
      taxGroupXmlid: top['tax_group_id'] || null,
      datevCode: top['l10n_de_datev_code'] || null,
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      repartitionLines: rec.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        factorPercent: line['factor_percent'] ?? '100',
        tagNames: splitList(line['tag_ids'] ?? '', ','),
        accountXmlid: line['account_id'] || null,
      })),
    };
  });

  const taxGroups = groupRows.map((r) => ({
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@de'] ?? ''),
    countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'DE',
  }));

  const fiscalPositions = [...parsedFps.entries()].map(([xmlid, parsed]) => ({
    xmlid,
    sequence: intOf(parsed.top['sequence'] ?? '', 0),
    name: translated(parsed.top['name'] ?? '', parsed.top['name@de'] ?? ''),
    autoApply: boolOf(parsed.top['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(parsed.top['vat_required'] ?? '') ?? false,
    active: boolOf(parsed.top['active'] ?? '') ?? true,
    countryCode: countryCodeOf(parsed.top['country_id'] ?? ''),
    countryGroupXmlid: parsed.top['country_group_id'] || null,
    accountMappings: parsed.accountMappings,
  }));

  const depreciationModels = depreciationRows.map((r) => ({
    xmlid: r['id'] ?? '',
    method: r['method'] ?? '',
    methodNumber: intOf(r['method_number'] ?? '', 0),
    methodPeriod: intOf(r['method_period'] ?? '', 12),
    methodProgressFactor: r['method_progress_factor'] || null,
  }));

  const counts = {
    accounts: accounts.length,
    accountTagLinks: accounts.reduce((n, a) => n + a.tagXmlids.length, 0),
    accountTaxLinks: accounts.reduce((n, a) => n + a.taxXmlids.length, 0),
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    fiscalPositionAccountMappings: fiscalPositions.reduce(
      (n, f) => n + f.accountMappings.length,
      0,
    ),
    taxes: taxes.length,
    percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
    groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
    repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
    repartitionTagNames: taxes.reduce(
      (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
      0,
    ),
    fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
    originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
    datevCodes: taxes.filter((t) => t.datevCode).length,
    depreciationModels: depreciationModels.length,
  };

  assertConsistent(accounts, taxes, taxGroups, fiscalPositions);
  templateBundles[template] = {
    templateCode: template,
    counts,
    accounts,
    taxGroups,
    fiscalPositions,
    taxes,
    depreciationModels,
  };
  summary[template] = counts;
}

function assertConsistent(
  accounts: { xmlid: string; taxXmlids: readonly string[] }[],
  taxes: {
    xmlid: string;
    taxGroupXmlid: string | null;
    fiscalPositionXmlids: readonly string[];
    originalTaxXmlids: readonly string[];
  }[],
  groups: { xmlid: string }[],
  fiscalPositions: { xmlid: string }[],
): void {
  const accountXmlids = new Set(accounts.map((a) => a.xmlid));
  const taxXmlids = new Set(taxes.map((t) => t.xmlid));
  const groupXmlids = new Set(groups.map((g) => g.xmlid));
  const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
  if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
  if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
      throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
    }
    for (const fp of tax.fiscalPositionXmlids) {
      if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxXmlids.has(original))
        throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const account of accounts) {
    for (const tax of account.taxXmlids) {
      if (!taxXmlids.has(tax))
        throw new Error(`dangling account tax_ids: ${account.xmlid} -> ${tax}`);
    }
  }
}

const expected: Record<string, Record<string, number>> = {
  de_skr03: {
    accounts: 1304,
    accountTagLinks: 1272,
    accountTaxLinks: 176,
    taxGroups: 6,
    fiscalPositions: 6,
    fiscalPositionAccountMappings: 24,
    taxes: 49,
    percentTaxes: 49,
    groupTaxes: 0,
    repartitionLines: 242,
    repartitionTagNames: 164,
    fiscalPositionLinks: 59,
    originalTaxLinks: 15,
    datevCodes: 4,
    depreciationModels: 16,
  },
  de_skr04: {
    accounts: 1222,
    accountTagLinks: 1194,
    accountTaxLinks: 147,
    taxGroups: 6,
    fiscalPositions: 6,
    fiscalPositionAccountMappings: 24,
    taxes: 49,
    percentTaxes: 49,
    groupTaxes: 0,
    repartitionLines: 242,
    repartitionTagNames: 162,
    fiscalPositionLinks: 63,
    originalTaxLinks: 15,
    datevCodes: 4,
    depreciationModels: 16,
  },
};

for (const template of TEMPLATES) {
  const counts = (summary[template] ?? {}) as Record<string, number>;
  for (const [key, want] of Object.entries(expected[template] ?? {})) {
    if (counts[key] !== want) {
      throw new Error(`count drift ${template}: ${key} = ${counts[key]}, expected ${want}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_de',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-{skr03,skr04}.csv',
      'data/template/account.tax-{skr03,skr04}.csv',
      'data/template/account.tax.group-{skr03,skr04}.csv',
      'data/template/account.fiscal.position-{skr03,skr04}.csv',
      'data/template/account.depreciation.model-{skr03,skr04}.csv',
    ],
  },
  templates: templateBundles,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(summary, null, 2)}\n`);
