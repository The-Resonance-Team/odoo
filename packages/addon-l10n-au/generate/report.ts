/**
 * One-off generator for the Australia (l10n_au) BAS tax report structures.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_au/data/bas_{a,c,d,f,g,u,v,w,x,y}.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-au/generate/report.ts
 *
 * Every file's root is <odoo auto_sequence="1">, so each record gets a
 * sequence from Odoo's XML loader counter (odoo/tools/convert.py:620-666):
 * the counter is per file, starts at 0 and adds 10 for every created record
 * of a model that has a sequence field, in creation order. A line's nested
 * records are created after it, in the order their one2many fields appear,
 * which is plain document order here.
 *
 * hierarchy_level is the XML value: every line sets it explicitly.
 * foldability reproduces account.report.line._compute_foldability
 * (account_report.py:490-502) with no groupby in these reports.
 * Formulas are whitespace-normalized but otherwise verbatim, signs
 * included. Each expression records the tax tag names, report line codes
 * and account code prefixes its formula reads; an aggregation reference to a
 * line of another BAS report is recorded as a foreign line code.
 *
 * After generating, run `bun fmt packages/addon-l10n-au`.
 */
import { resolve } from 'node:path';

import { fieldEval, fieldRef, fieldText, normalized } from './record';
import type { ReportRow } from './report-types';
import { translated } from './values';
import { type XmlNode, parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const dataDir = resolve(odooOld, 'addons/l10n_au/data');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

/** Manifest data order of the BAS report files. */
const FILES = ['a', 'c', 'd', 'f', 'g', 'u', 'v', 'w', 'x', 'y'] as const;

const sources = await Promise.all(
  FILES.map(async (suffix) => ({
    suffix,
    text: await Bun.file(resolve(dataDir, `bas_${suffix}.xml`)).text(),
  })),
);

const reports: ReportRow[] = [];

for (const { suffix, text } of sources) {
  const parsed = parseXml(text);
  const odoo = parsed.children.find((child) => child.tag === 'odoo');
  if (!odoo) throw new Error(`bas_${suffix}.xml: no <odoo> root`);
  if (odoo.attrs.auto_sequence !== '1') {
    throw new Error(`bas_${suffix}.xml: expected auto_sequence="1"`);
  }

  let report: ReportRow | null = null;
  let sequence = 0;
  const nextSequence = (): number => {
    sequence += 10;
    return sequence;
  };

  const walk = (node: XmlNode, lineStack: string[]): void => {
    for (const child of node.children) {
      if (child.tag !== 'record') {
        walk(child, lineStack);
        continue;
      }
      const model = child.attrs.model ?? '';
      const xmlid = child.attrs.id ?? '';
      if (model === 'account.report') {
        if (report) throw new Error(`bas_${suffix}.xml: second account.report`);
        report = {
          xmlid,
          name: translated(fieldText(child, 'name')),
          rootReportXmlid: fieldRef(child, 'root_report_id'),
          countryXmlid: fieldRef(child, 'country_id'),
          filterMultiCompany: fieldText(child, 'filter_multi_company') || null,
          allowForeignVat: fieldEval(child, 'allow_foreign_vat'),
          defaultOpeningDateFilter: fieldText(child, 'default_opening_date_filter') || null,
          onlyTaxExigible: fieldEval(child, 'only_tax_exigible'),
          sequence: nextSequence(),
          columns: [],
          lines: [],
          expressions: [],
        };
      } else if (!report) {
        throw new Error(`bas_${suffix}.xml: ${xmlid} before the report`);
      } else if (model === 'account.report.column') {
        report.columns.push({
          xmlid,
          sequence: nextSequence(),
          name: translated(fieldText(child, 'name')),
          expressionLabel: fieldText(child, 'expression_label'),
        });
      } else if (model === 'account.report.line') {
        const parentXmlid = lineStack[lineStack.length - 1] ?? null;
        const parent = report.lines.find((line) => line.xmlid === parentXmlid) ?? null;
        const explicitLevel = fieldText(child, 'hierarchy_level');
        report.lines.push({
          xmlid,
          code: fieldText(child, 'code') || null,
          name: translated(fieldText(child, 'name')),
          hierarchyLevel: explicitLevel
            ? Number(explicitLevel)
            : parent
              ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
              : 1,
          sequence: nextSequence(),
          parentXmlid,
          foldability: 'always_unfolded',
          childXmlids: [],
          expressions: [],
        });
        walk(child, [...lineStack, xmlid]);
        continue;
      } else if (model === 'account.report.expression') {
        const lineXmlid = lineStack[lineStack.length - 1];
        if (!lineXmlid) throw new Error(`bas_${suffix}.xml: expression without line: ${xmlid}`);
        report.expressions.push({
          xmlid,
          lineXmlid,
          label: fieldText(child, 'label'),
          engine: fieldText(child, 'engine'),
          formula: normalized(child, 'formula') ?? '',
          subformula: normalized(child, 'subformula'),
          sequence: nextSequence(),
          references: { taxTags: [], lineCodes: [], foreignLineCodes: [], accountCodes: [] },
        });
      } else {
        throw new Error(`bas_${suffix}.xml: unexpected model ${model}`);
      }
      walk(child, lineStack);
    }
  };

  walk(odoo, []);
  if (!report) throw new Error(`bas_${suffix}.xml: no account.report record`);
  reports.push(report);
}

const lineByXmlid = new Map(
  reports.flatMap((report) => report.lines.map((line) => [line.xmlid, line] as const)),
);
for (const report of reports) {
  for (const line of report.lines) {
    if (line.parentXmlid) {
      const parent = lineByXmlid.get(line.parentXmlid);
      if (!parent) throw new Error(`dangling parent ${line.parentXmlid}`);
      parent.childXmlids.push(line.xmlid);
    }
  }
}
for (const report of reports) {
  const ownCodes = new Map<string, string>();
  for (const line of report.lines) {
    if (line.code) ownCodes.set(line.code, line.xmlid);
  }
  for (const expression of report.expressions) {
    const line = lineByXmlid.get(expression.lineXmlid);
    if (!line) throw new Error(`dangling expression line ${expression.lineXmlid}`);
    line.expressions.push(expression);
    const refs = expression.references;
    if (expression.engine === 'tax_tags') {
      refs.taxTags = [
        ...new Set(
          expression.formula
            .split(/[\s+|-]+/)
            .map((token) => token.trim())
            .filter((token) => token !== ''),
        ),
      ];
    } else if (expression.engine === 'aggregation') {
      const codes = new Set<string>();
      for (const match of expression.formula.matchAll(/([A-Za-z0-9_]+)\./g)) {
        codes.add(match[1] as string);
      }
      for (const code of codes) {
        if (ownCodes.has(code)) {
          refs.lineCodes.push(code);
        } else if (
          reports.some((candidate) =>
            candidate.lines.some((candidateLine) => candidateLine.code === code),
          )
        ) {
          refs.foreignLineCodes.push(code);
        } else {
          throw new Error(
            `bas_${report.xmlid}: aggregation reference ${code} resolves to no BAS line`,
          );
        }
      }
    } else if (expression.engine === 'account_codes') {
      refs.accountCodes = [
        ...new Set(
          expression.formula
            .split(/[\s+-]+/)
            .map((token) => token.trim())
            .filter((token) => /^\d+$/.test(token)),
        ),
      ];
    }
  }
  for (const line of report.lines) {
    const hasAggregation = line.expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    line.foldability = line.childXmlids.length
      ? 'always_unfolded'
      : hasAggregation
        ? 'never_unfolded'
        : 'always_unfolded';
  }
}

const allExpressions = reports.flatMap((report) => report.expressions);
const byEngine = (engine: string): number =>
  allExpressions.filter((expression) => expression.engine === engine).length;
const counts = {
  reports: reports.length,
  columns: reports.reduce((sum, report) => sum + report.columns.length, 0),
  lines: reports.reduce((sum, report) => sum + report.lines.length, 0),
  expressions: allExpressions.length,
  taxTagExpressions: byEngine('tax_tags'),
  aggregationExpressions: byEngine('aggregation'),
  accountCodesExpressions: byEngine('account_codes'),
  domainExpressions: byEngine('domain'),
  externalExpressions: byEngine('external'),
};

// Fail closed on drift: re-check every count when the generator is re-run.
const expected: Record<keyof typeof counts, number> = {
  reports: 10,
  columns: 10,
  lines: 520,
  expressions: 478,
  taxTagExpressions: 193,
  aggregationExpressions: 225,
  accountCodesExpressions: 6,
  domainExpressions: 12,
  externalExpressions: 42,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[])
  .filter((key) => counts[key] !== expected[key])
  .map((key) => `${key} = ${counts[key]}, expected ${expected[key]}`);
if (drift.length > 0) throw new Error(`count drift:\n${drift.join('\n')}`);

const bundle = {
  provenance: {
    module: 'l10n_au',
    odooCommit: '67611077d3ee',
    sources: FILES.map((suffix) => `data/bas_${suffix}.xml`),
    autoSequence: true,
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
