/**
 * One-off generator for the Peru (l10n_pe) deployment bundle.
 *
 * Reads the pinned reference checkout and emits lib/bundle.json. Run from the
 * repository root (the output is committed; the generator never runs at
 * runtime):
 *
 *   ODOO_OLD_L10N_PE_DIR=/path/to/odoo-old/addons/l10n_pe \
 *     bun run packages/addon-l10n-pe/generate/bundle.ts
 *
 * The directory defaults to <repo>/../odoo-old/addons/l10n_pe and must be the
 * Odoo 20 addon at commit 67611077d3ee. Sources:
 *   data/template/account.account-pe.csv
 *   data/template/account.asset-pe.csv
 *   data/template/account.tax.group-pe.csv
 *   data/template/account.tax-pe.csv
 *   data/template/account.fiscal.position-pe.csv
 *   data/l10n_latam_document_type_data.xml
 * Views, city/district reference data, security and i18n are not parsed.
 */
import { resolve } from 'node:path';

import { parseCsvObjects, splitList } from './csv';

const repoRoot = resolve(import.meta.dir, '../../..');
const l10nDir = process.env.ODOO_OLD_L10N_PE_DIR ?? resolve(repoRoot, '../odoo-old/addons/l10n_pe');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

type Row = Record<string, string>;
type Text = Record<string, string>;

interface Repartition {
  repartitionType: string;
  documentType: string | null;
  accountXmlid: string | null;
  factorPercent: string;
}

interface Tax {
  xmlid: string;
  name: Text;
  description: Text | null;
  invoiceLabel: Text | null;
  ediTaxCode: string | null;
  ediUneceCategory: string | null;
  amount: string | null;
  typeTaxUse: string;
  sequence: number;
  includeBaseAmount: boolean;
  taxGroupXmlid: string | null;
  amountType: string;
  childrenTaxXmlids: string[];
  fiscalPositionXmlids: string[];
  originalTaxXmlids: string[];
  repartitionLines: Repartition[];
}

const readText = async (rel: string): Promise<string> => Bun.file(resolve(l10nDir, rel)).text();
const readCsv = async (rel: string): Promise<Row[]> => parseCsvObjects(await readText(rel));

function translated(row: Row, field: string, locales: readonly string[]): Text {
  const text: Text = {};
  if (row[field]) text.en_US = row[field];
  for (const locale of locales) {
    const value = row[`${field}@${locale}`];
    if (value) text[locale] = value;
  }
  return text;
}

function optionalTranslated(row: Row, field: string, locales: readonly string[]): Text | null {
  const text = translated(row, field, locales);
  return Object.keys(text).length > 0 ? text : null;
}

function toBool(value: string | undefined): boolean | null {
  if (!value) return null;
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  throw new Error(`unexpected boolean value ${value}`);
}

function parseDocumentTypes(xml: string) {
  const records = [...xml.matchAll(/<record[^>]*\bid=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/record>/g)];
  if (records.length === 0) throw new Error('no document type records parsed');
  return records.map(([, xmlid, body]) => {
    const fields = new Map<string, { text: string; ref?: string; eval?: string }>();
    for (const match of body!.matchAll(/<field\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/field>)/g)) {
      const attrs = match[1]!;
      const name = /name=['"]([^'"]+)['"]/.exec(attrs)?.[1];
      if (!name) continue;
      fields.set(name, {
        text: match[2] ?? '',
        ref: /ref=['"]([^'"]+)['"]/.exec(attrs)?.[1],
        eval: /eval=['"]([^'"]+)['"]/.exec(attrs)?.[1],
      });
    }
    const text = (name: string): string => fields.get(name)?.text ?? '';
    const doc: { es_419?: string } = {};
    const esName = text('name@es_419');
    if (esName) doc.es_419 = esName;
    const reportEs = text('report_name@es_419');
    return {
      xmlid: xmlid!,
      sequence: Number(text('sequence')),
      code: text('code'),
      name: { en_US: text('name'), ...doc },
      reportName: reportEs
        ? { en_US: text('report_name'), es_419: reportEs }
        : { en_US: text('report_name') },
      countryXmlid: fields.get('country_id')?.ref ?? null,
      docCodePrefix: text('doc_code_prefix'),
      internalType:
        fields.get('internal_type')?.eval === 'False' ? null : text('internal_type') || null,
    };
  });
}

function parseTaxes(rows: readonly Row[]): Tax[] {
  const taxes: Tax[] = [];
  let current: Tax | null = null;
  for (const row of rows) {
    if (row.id) {
      current = {
        xmlid: row.id,
        name: translated(row, 'name', ['es']),
        description: optionalTranslated(row, 'description', ['es']),
        invoiceLabel: optionalTranslated(row, 'invoice_label', ['es']),
        ediTaxCode: row.l10n_pe_edi_tax_code || null,
        ediUneceCategory: row.l10n_pe_edi_unece_category || null,
        amount: row.amount === '' ? null : row.amount!,
        typeTaxUse: row.type_tax_use!,
        sequence: row.sequence ? Number(row.sequence) : 1,
        includeBaseAmount: row.include_base_amount === '1',
        taxGroupXmlid: row.tax_group_id || null,
        amountType: row.amount_type || 'percent',
        childrenTaxXmlids: splitList(row.children_tax_ids),
        fiscalPositionXmlids: splitList(row.fiscal_position_ids),
        originalTaxXmlids: splitList(row.original_tax_ids),
        repartitionLines: [],
      };
      taxes.push(current);
    }
    if (row['repartition_line_ids/repartition_type']) {
      if (!current) throw new Error('repartition continuation before the first tax');
      current.repartitionLines.push({
        repartitionType: row['repartition_line_ids/repartition_type']!,
        documentType: row['repartition_line_ids/document_type'] || null,
        accountXmlid: row['repartition_line_ids/account_id'] || null,
        factorPercent: row['repartition_line_ids/factor_percent'] || '100',
      });
    }
  }
  return taxes;
}

const [accountRows, assetRows, taxGroupRows, taxRows, fiscalPositionRows, documentTypeXml] =
  await Promise.all([
    readCsv('data/template/account.account-pe.csv'),
    readCsv('data/template/account.asset-pe.csv'),
    readCsv('data/template/account.tax.group-pe.csv'),
    readCsv('data/template/account.tax-pe.csv'),
    readCsv('data/template/account.fiscal.position-pe.csv'),
    readText('data/l10n_latam_document_type_data.xml'),
  ]);

const accounts = accountRows.map((row) => ({
  xmlid: row.id!,
  code: row.code!,
  name: translated(row, 'name', ['es']),
  accountType: row.account_type!,
  reconcile: toBool(row.reconcile) ?? false,
  description: optionalTranslated(row, 'description', ['es']),
  taxXmlids: splitList(row.tax_ids),
  assetModelXmlids: splitList(row.asset_model_ids),
}));
const assetModels = assetRows.map((row) => ({
  xmlid: row.id!,
  name: row.name!,
  accountAssetXmlid: row.account_asset_id!,
  accountDepreciationXmlid: row.account_depreciation_id!,
  accountDepreciationExpenseXmlid: row.account_depreciation_expense_id!,
  methodNumber: Number(row.method_number),
  methodPeriod: Number(row.method_period),
}));
const taxGroups = taxGroupRows.map((row) => ({
  xmlid: row.id!,
  name: translated(row, 'name', ['es']),
  sequence: Number(row.sequence),
  countryXmlid: row.country_id!,
}));
const fiscalPositions = fiscalPositionRows.map((row) => ({
  xmlid: row.id!,
  name: translated(row, 'name', ['es']),
  autoApply: toBool(row.auto_apply) ?? false,
  countryXmlid: row.country_id || null,
  sequence: Number(row.sequence),
}));
const documentTypes = parseDocumentTypes(documentTypeXml);
const taxes = parseTaxes(taxRows);

const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const taxXmlids = new Set(taxes.map((row) => row.xmlid));
const taxGroupXmlids = new Set(taxGroups.map((row) => row.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !taxGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`tax ${tax.xmlid} references unknown group ${tax.taxGroupXmlid}`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!taxXmlids.has(child))
      throw new Error(`tax ${tax.xmlid} references unknown child ${child}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`tax ${tax.xmlid} references unknown account ${line.accountXmlid}`);
    }
  }
}
for (const documentType of documentTypes) {
  if (documentType.countryXmlid !== 'base.pe') {
    throw new Error(`document type ${documentType.xmlid} is not a PE document`);
  }
}

const bundle = {
  provenance: {
    odooVersion: '20',
    odooCommit: '67611077d3ee',
    sources: [
      'addons/l10n_pe/data/template/account.account-pe.csv',
      'addons/l10n_pe/data/template/account.asset-pe.csv',
      'addons/l10n_pe/data/template/account.tax.group-pe.csv',
      'addons/l10n_pe/data/template/account.tax-pe.csv',
      'addons/l10n_pe/data/template/account.fiscal.position-pe.csv',
      'addons/l10n_pe/data/l10n_latam_document_type_data.xml',
    ],
  },
  counts: {
    accounts: accounts.length,
    assetModels: assetModels.length,
    documentTypes: documentTypes.length,
    fiscalPositions: fiscalPositions.length,
    taxGroups: taxGroups.length,
    taxes: taxes.length,
    taxRepartitionLines: taxes.reduce((count, tax) => count + tax.repartitionLines.length, 0),
  },
  accounts,
  assetModels,
  documentTypes,
  fiscalPositions,
  taxGroups,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}: ${JSON.stringify(bundle.counts)}\n`);
