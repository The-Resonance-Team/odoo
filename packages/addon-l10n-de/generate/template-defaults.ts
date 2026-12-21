/**
 * One-off generator for the German chart-template defaults.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_de Python template
 * declarations and emits lib/template-defaults.json. Run from the repository
 * root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-de/generate/template-defaults.ts
 *
 * Provenance:
 *   addons/l10n_de/models/chart_template.py:9-16 (_get_de_res_company)
 *   addons/l10n_de/models/template_de_skr03.py (template data, company,
 *     reconcile models and account defaults)
 *   addons/l10n_de/models/template_de_skr04.py (same for SKR04)
 *
 * The parser is line-based on purpose: these Odoo files are regular,
 * hand-formatted Python dict literals, and a full Python parser is not worth
 * its weight for a one-off generator. Every extracted count is asserted.
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_de');
const outFile = resolve(generatorDir, '../lib/template-defaults.json');

async function readSource(relPath: string): Promise<string[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return text.split('\n');
}

/** Lines of the `return { ... }` block of one template function. */
function returnBlock(lines: string[], functionName: string): string[] {
  const start = lines.findIndex((line) => line.includes(`def ${functionName}(`));
  if (start < 0) throw new Error(`missing function ${functionName}`);
  const body: string[] = [];
  let inside = false;
  for (const line of lines.slice(start)) {
    if (!inside) {
      if (/^\s+return \{$/.test(line)) inside = true;
      continue;
    }
    if (/^ {8}\}$/.test(line)) return body;
    body.push(line);
  }
  throw new Error(`unterminated return block in ${functionName}`);
}

const STRING_PAIR = /^\s+'([^']+)': '([^']*)',$/;
const VALUE_PAIR = /^\s+'([^']+)': (?:'([^']*)'|(True|False|-?\d+(?:\.\d+)?)),$/;

export type FlatValue = string | boolean | number;

/** Flat `'field': value` mapping (template data and res.company defaults). */
function parseFlatMap(lines: string[]): Record<string, FlatValue> {
  const out: Record<string, FlatValue> = {};
  for (const line of lines) {
    const match = VALUE_PAIR.exec(line);
    if (!match) continue;
    const [, key, text, literal] = match;
    if (text !== undefined) out[key as string] = text;
    else if (literal === 'True') out[key as string] = true;
    else if (literal === 'False') out[key as string] = false;
    else out[key as string] = Number(literal);
  }
  return out;
}

/** `'xmlid': { 'field': 'value', ... }` mapping (account defaults). */
function parseNestedMap(lines: string[]): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  let current: Record<string, string> | null = null;
  for (const line of lines) {
    const open = /^ {12}'([^']+)': \{$/.exec(line);
    if (open) {
      current = {};
      out[open[1] as string] = current;
      continue;
    }
    if (/^ {12}\},$/.test(line)) {
      current = null;
      continue;
    }
    const pair = STRING_PAIR.exec(line);
    if (pair && current) current[pair[1] as string] = pair[2] as string;
  }
  return out;
}

interface ReconcileLine {
  account_xmlid: string | null;
  amount_type: string | null;
  tax_xmlids: string[];
  amount_string: string | null;
  label: string | null;
}

interface ReconcileModel {
  xmlid: string;
  name: string;
  line_ids: ReconcileLine[];
}

/** `'xmlid': { 'name': ..., 'line_ids': [Command.create({...})] }`. */
function parseReconcileModels(lines: string[]): ReconcileModel[] {
  const models: ReconcileModel[] = [];
  let model: ReconcileModel | null = null;
  let line: ReconcileLine | null = null;
  let collectingTaxes = false;
  for (const raw of lines) {
    const text = raw.trim();
    const open = /^'([^']+)': \{$/.exec(text);
    if (open && !line) {
      model = { xmlid: open[1] as string, name: '', line_ids: [] };
      models.push(model);
      continue;
    }
    if (text === 'Command.create({') {
      line = {
        account_xmlid: null,
        amount_type: null,
        tax_xmlids: [],
        amount_string: null,
        label: null,
      };
      model?.line_ids.push(line);
      continue;
    }
    if (text === 'Command.set([') {
      collectingTaxes = true;
      continue;
    }
    if (collectingTaxes) {
      const tax = /^'([^']+)',$/.exec(text);
      if (tax && line) line.tax_xmlids.push(tax[1] as string);
      if (text === ']),') collectingTaxes = false;
      continue;
    }
    const pair = /^'([^']+)': '([^']*)',$/.exec(text);
    if (pair) {
      const [, key, value] = pair;
      if (line && key !== 'tax_ids') {
        if (key === 'account_id') line.account_xmlid = value as string;
        else if (key === 'amount_type') line.amount_type = value as string;
        else if (key === 'amount_string') line.amount_string = value as string;
        else if (key === 'label') line.label = value as string;
      } else if (!line && key === 'name' && model) {
        model.name = value as string;
      }
      continue;
    }
    if (text === '}),') {
      line = null;
      continue;
    }
    if (text === '},') {
      model = null;
      line = null;
    }
  }
  return models;
}

const chartLines = await readSource('models/chart_template.py');
const sharedCompany = parseFlatMap(returnBlock(chartLines, '_get_de_res_company'));

interface TemplateDefaults {
  templateCode: string;
  codeDigits: string;
  name: string;
  company: Record<string, FlatValue>;
  reconcileModels: ReconcileModel[];
  accounts: Record<string, Record<string, string>>;
}

const templateSources = await Promise.all(
  ['de_skr03', 'de_skr04'].map(async (template) => ({
    template,
    lines: await readSource(`models/template_${template}.py`),
  })),
);

const templates: Record<string, TemplateDefaults> = {};
for (const { template, lines } of templateSources) {
  const data = parseFlatMap(returnBlock(lines, `_get_${template}_template_data`));
  const company = parseFlatMap(returnBlock(lines, `_get_${template}_res_company`));
  const reconcileModels = parseReconcileModels(
    returnBlock(lines, `_get_${template}_reconcile_model`),
  );
  const accounts = parseNestedMap(returnBlock(lines, `_get_${template}_account_account`));
  templates[template] = {
    templateCode: template,
    codeDigits: String(data['code_digits'] ?? ''),
    name: String(data['name'] ?? ''),
    company,
    reconcileModels,
    accounts,
  };
}

const expected = {
  de_skr03: {
    codeDigits: '4',
    name: 'German Chart of Accounts SKR03',
    company: 16,
    reconcileModels: 6,
    reconcileLines: 6,
    accounts: 49,
  },
  de_skr04: {
    codeDigits: '4',
    name: 'German chart of accounts SKR04',
    company: 18,
    reconcileModels: 6,
    reconcileLines: 6,
    accounts: 45,
  },
};
for (const [code, want] of Object.entries(expected)) {
  const got = templates[code];
  if (!got) throw new Error(`missing ${code}`);
  const actual = {
    codeDigits: got.codeDigits,
    name: got.name,
    company: Object.keys(got.company).length,
    reconcileModels: got.reconcileModels.length,
    reconcileLines: got.reconcileModels.reduce((n, m) => n + m.line_ids.length, 0),
    accounts: Object.keys(got.accounts).length,
  };
  for (const [key, value] of Object.entries(want)) {
    if ((actual as Record<string, unknown>)[key] !== value) {
      throw new Error(
        `count drift ${code}. ${key} = ${String((actual as Record<string, unknown>)[key])}, expected ${String(value)}`,
      );
    }
  }
}

const output = {
  provenance: {
    module: 'l10n_de',
    odooCommit: '67611077d3ee',
    sources: [
      'models/chart_template.py (_get_de_res_company)',
      'models/template_de_skr03.py',
      'models/template_de_skr04.py',
    ],
  },
  sharedCompany,
  templates,
};

await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify({ sharedCompany, templates: Object.fromEntries(Object.entries(templates).map(([k, v]) => [k, { codeDigits: v.codeDigits, name: v.name, company: Object.keys(v.company).length, reconcileModels: v.reconcileModels.length, accounts: Object.keys(v.accounts).length }])) }, null, 2)}\n`,
);
