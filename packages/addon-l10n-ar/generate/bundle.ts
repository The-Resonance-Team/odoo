/**
 * One-off generator for the Argentina (l10n_ar) chart-template bundle.
 *
 * It reads the pinned Odoo 20 sources and writes lib/chart-bundle.json. Run it
 * from the repository root with the pinned checkout reachable:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ar/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee), under addons/l10n_ar/data/template/:
 *   account.account-ar_{base,ex,ri}.csv
 *   account.tax-ar_{base,ex,ri}.csv
 *   account.tax.group-ar_{base,ex,ri}.csv
 *   account.fiscal.position-ar_ri.csv
 *   account.depreciation.model-ar_base.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): empty cells keep the ORM
 * default, a tax's continuation rows fill its repartition lines. Template
 * inheritance is kept as-is: each template stores its own rows and a later
 * template's refs may resolve through its parents (ar_ex -> ar_base,
 * ar_ri -> ar_ex -> ar_base), exactly as the chart loader applies them.
 *
 * The generator fails loudly on count drift, duplicate xmlids and dangling
 * references. It writes plain 2-space JSON: run `bun fmt packages/addon-l10n-ar`
 * afterwards so the committed bundle satisfies the format check.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import {
  parseAccounts,
  parseDepreciationModels,
  parseFiscalPositions,
  parseTaxGroups,
  parseTaxes,
} from './records';

const TEMPLATES = ['ar_base', 'ar_ex', 'ar_ri'] as const;
type TemplateCode = (typeof TEMPLATES)[number];

/** `parent` of each template (models/template_ar_ex.py:10-17, template_ar_ri.py:10-17). */
const PARENTS: Readonly<Record<TemplateCode, readonly TemplateCode[]>> = {
  ar_base: [],
  ar_ex: ['ar_base'],
  ar_ri: ['ar_ex', 'ar_base'],
};

const moduleDir = resolve(import.meta.dir, '..');
const repoRoot = resolve(moduleDir, '../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ar');
const outFile = resolve(moduleDir, 'lib/chart-bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const file = Bun.file(resolve(l10nDir, relPath));
  if (!(await file.exists())) return [];
  return toObjects(parseCsv(await file.text()));
}

interface TemplateData {
  accounts: ReturnType<typeof parseAccounts>;
  taxGroups: ReturnType<typeof parseTaxGroups>;
  taxes: ReturnType<typeof parseTaxes>;
  fiscalPositions: ReturnType<typeof parseFiscalPositions>;
  depreciationModels: ReturnType<typeof parseDepreciationModels>;
}

const templates = Object.fromEntries(
  await Promise.all(
    TEMPLATES.map(async (template) => [
      template,
      {
        accounts: parseAccounts(await readCsv(`data/template/account.account-${template}.csv`)),
        taxGroups: parseTaxGroups(await readCsv(`data/template/account.tax.group-${template}.csv`)),
        taxes: parseTaxes(await readCsv(`data/template/account.tax-${template}.csv`)),
        fiscalPositions: parseFiscalPositions(
          await readCsv(`data/template/account.fiscal.position-${template}.csv`),
        ),
        depreciationModels: parseDepreciationModels(
          await readCsv(`data/template/account.depreciation.model-${template}.csv`),
        ),
      },
    ]),
  ),
) as Record<TemplateCode, TemplateData>;

type Kind = keyof TemplateData;

interface XmlidRow {
  readonly xmlid: string;
}

function rows(template: TemplateCode, kind: Kind): readonly XmlidRow[] {
  return templates[template][kind] as unknown as readonly XmlidRow[];
}

/** Every xmlid visible from `template`: its own rows plus its parents'. */
function visibleXmlids(template: TemplateCode, kind: Kind): Set<string> {
  const ids = new Set<string>();
  for (const current of [template, ...PARENTS[template]]) {
    for (const row of rows(current, kind)) ids.add(row.xmlid);
  }
  return ids;
}

function fail(message: string): never {
  throw new Error(message);
}

const KINDS: readonly Kind[] = [
  'accounts',
  'taxGroups',
  'taxes',
  'fiscalPositions',
  'depreciationModels',
];

for (const template of TEMPLATES) {
  for (const kind of KINDS) {
    const ids = rows(template, kind).map((row) => row.xmlid);
    if (new Set(ids).size !== ids.length) fail(`duplicate ${kind} xmlid in ${template}`);
  }

  const accountIds = visibleXmlids(template, 'accounts');
  const taxIds = visibleXmlids(template, 'taxes');
  const groupIds = visibleXmlids(template, 'taxGroups');
  const positionIds = visibleXmlids(template, 'fiscalPositions');
  const depreciationIds = visibleXmlids(template, 'depreciationModels');

  const data = templates[template] as unknown as TemplateData;
  for (const row of data.accounts) {
    if (row.parentXmlid && !accountIds.has(row.parentXmlid))
      fail(`${template}: dangling parent_id ${row.parentXmlid}`);
    if (row.depreciationModelXmlid && !depreciationIds.has(row.depreciationModelXmlid))
      fail(`${template}: dangling depreciation_model_id ${row.depreciationModelXmlid}`);
    for (const tax of row.taxXmlids)
      if (!taxIds.has(tax)) fail(`${template}: dangling tax_ids ${tax}`);
  }
  for (const row of data.taxes) {
    if (row.taxGroupXmlid && !groupIds.has(row.taxGroupXmlid))
      fail(`${template}: dangling tax_group_id ${row.taxGroupXmlid}`);
    for (const position of row.fiscalPositionXmlids)
      if (!positionIds.has(position)) fail(`${template}: dangling fiscal_position_ids ${position}`);
    for (const original of row.originalTaxXmlids)
      if (!taxIds.has(original)) fail(`${template}: dangling original_tax_ids ${original}`);
    for (const child of row.childrenTaxXmlids)
      if (!taxIds.has(child)) fail(`${template}: dangling children_tax_ids ${child}`);
    for (const line of row.repartitionLines) {
      if (line.accountXmlid && !accountIds.has(line.accountXmlid))
        fail(`${template}: dangling repartition account ${line.accountXmlid}`);
    }
    if (row.repartitionLines.length === 0)
      fail(`${template}: tax ${row.xmlid} has no repartition line`);
  }
  for (const row of data.fiscalPositions) {
    for (const responsibility of row.responsibilityTypeXmlids) {
      if (!responsibility.startsWith('l10n_ar.res_'))
        fail(`${template}: unexpected responsibility ref ${responsibility}`);
    }
  }
}

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);
const allTemplates = TEMPLATES.map((template) => templates[template] as unknown as TemplateData);
const allTaxes = allTemplates.flatMap((template) => template.taxes);

const counts = {
  templates: TEMPLATES.length,
  accounts: sum(allTemplates.map((template) => template.accounts.length)),
  taxGroups: sum(allTemplates.map((template) => template.taxGroups.length)),
  taxes: allTaxes.length,
  fiscalPositions: sum(allTemplates.map((template) => template.fiscalPositions.length)),
  depreciationModels: sum(allTemplates.map((template) => template.depreciationModels.length)),
  repartitionLines: sum(allTaxes.map((tax) => tax.repartitionLines.length)),
  taxGroupVatCodes: sum(
    allTemplates.map((template) => template.taxGroups.filter((group) => group.vatAfipCode).length),
  ),
  taxGroupTributeCodes: sum(
    allTemplates.map(
      (template) => template.taxGroups.filter((group) => group.tributeAfipCode).length,
    ),
  ),
  fiscalPositionLinks: sum(
    allTemplates.map((template) =>
      template.fiscalPositions.reduce((n, row) => n + row.responsibilityTypeXmlids.length, 0),
    ),
  ),
  taxFiscalPositionLinks: sum(allTaxes.map((tax) => tax.fiscalPositionXmlids.length)),
  taxOriginalLinks: sum(allTaxes.map((tax) => tax.originalTaxXmlids.length)),
};

const expected: Record<string, number> = {
  templates: 3,
  accounts: 381,
  taxGroups: 120,
  taxes: 75,
  fiscalPositions: 4,
  depreciationModels: 4,
  repartitionLines: 300,
  taxGroupVatCodes: 27,
  taxGroupTributeCodes: 93,
  fiscalPositionLinks: 4,
  taxFiscalPositionLinks: 35,
  taxOriginalLinks: 16,
};
for (const [key, expectedValue] of Object.entries(expected)) {
  const actual = counts[key as keyof typeof counts];
  if (actual !== expectedValue) fail(`count drift: ${key} = ${actual}, expected ${expectedValue}`);
}

const bundle = {
  provenance: {
    module: 'l10n_ar',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-{ar_base,ar_ex,ar_ri}.csv',
      'data/template/account.tax-{ar_base,ar_ex,ar_ri}.csv',
      'data/template/account.tax.group-{ar_base,ar_ex,ar_ri}.csv',
      'data/template/account.fiscal.position-ar_ri.csv',
      'data/template/account.depreciation.model-ar_base.csv',
    ],
  },
  counts,
  templates,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
