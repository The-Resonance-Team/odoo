// Generates lib/chart-bundle.json from the pinned l10n_cl template data.
import { findAll } from './xml';
import {
  boolOrNull,
  numberOrNull,
  readCsv,
  readXml,
  refField,
  splitList,
  textField,
  translated,
  writeBundle,
} from './io';

export async function generateChartBundle(): Promise<void> {
  const provenance = {
    odooCommit: '67611077d3ee',
    sources: [
      'addons/l10n_cl/data/template/account.account-cl.csv',
      'addons/l10n_cl/data/template/account.tax-cl.csv',
      'addons/l10n_cl/data/template/account.tax.group-cl.csv',
      'addons/l10n_cl/data/template/account.fiscal.position-cl.csv',
      'addons/l10n_cl/data/template/account.depreciation.model-cl.csv',
      'addons/l10n_cl/data/l10n_cl_chart_data.xml',
      'addons/l10n_cl/data/account_tax_tags_data.xml',
    ],
  };
  const accounts = (await readCsv('data/template/account.account-cl.csv')).map((row) => ({
    xmlid: row.id!,
    code: row.code || null,
    name: translated(row.name, row['name@es']),
    accountType: row.account_type,
    reconcile: boolOrNull(row.reconcile),
    nonTrade: boolOrNull(row.non_trade),
    tagXmlids: splitList(row.tag_ids),
    description: translated(row.description || undefined, row['description@es'] || undefined),
    depreciationModelXmlid: row.depreciation_model_id || null,
    taxXmlids: splitList(row.tax_ids),
  }));
  const taxGroups = (await readCsv('data/template/account.tax.group-cl.csv')).map((row) => ({
    xmlid: row.id!,
    name: translated(row.name, row['name@es']),
    countryCode: row.country_id ? row.country_id.split('.')[1]!.toUpperCase() : null,
  }));
  const taxes: Record<string, unknown>[] = [];
  {
    let current:
      | (Record<string, unknown> & { repartitionLines: Record<string, unknown>[] })
      | null = null;
    for (const row of await readCsv('data/template/account.tax-cl.csv')) {
      if (row.id) {
        current = {
          xmlid: row.id,
          name: translated(row.name, row['name@es']),
          description: translated(row.description || undefined, row['description@es'] || undefined),
          invoiceLabel: translated(row.invoice_label, row['invoice_label@es']),
          amount: row.amount || null,
          amountType: row.amount_type || null,
          typeTaxUse: row.type_tax_use || null,
          siiCode: numberOrNull(row.l10n_cl_sii_code),
          taxGroupXmlid: row.tax_group_id || null,
          active: boolOrNull(row.active),
          sequence: numberOrNull(row.sequence),
          fiscalPositionXmlids: splitList(row.fiscal_position_ids),
          originalTaxXmlids: splitList(row.original_tax_ids),
          repartitionLines: [],
        };
        taxes.push(current);
      }
      if (!current) continue;
      if (Object.keys(row).some((key) => key.startsWith('repartition_line_ids/') && row[key])) {
        current.repartitionLines.push({
          repartitionType: row['repartition_line_ids/repartition_type'] || null,
          documentType: row['repartition_line_ids/document_type'] || null,
          tagNames: splitList(row['repartition_line_ids/tag_ids']),
          accountXmlid: row['repartition_line_ids/account_id'] || null,
          factorPercent: numberOrNull(row['repartition_line_ids/factor_percent']),
        });
      }
    }
  }
  const fiscalPositions: Record<string, unknown>[] = [];
  {
    let current: (Record<string, unknown> & { accountMappings: Record<string, string>[] }) | null =
      null;
    for (const row of await readCsv('data/template/account.fiscal.position-cl.csv')) {
      if (row.id) {
        current = {
          xmlid: row.id,
          name: translated(row.name, row['name@es']),
          countryCode: row.country_id ? row.country_id.split('.')[1]!.toUpperCase() : null,
          accountMappings: [],
        };
        fiscalPositions.push(current);
      }
      if (!current) continue;
      if (row['account_ids/account_src_id'] || row['account_ids/account_dest_id']) {
        current.accountMappings.push({
          src: row['account_ids/account_src_id']!,
          dest: row['account_ids/account_dest_id']!,
        });
      }
    }
  }
  const depreciationModels = (await readCsv('data/template/account.depreciation.model-cl.csv')).map(
    (row) => ({
      xmlid: row.id!,
      method: row.method,
      methodNumber: numberOrNull(row.method_number),
      methodPeriod: numberOrNull(row.method_period),
      methodProgressFactor: row.method_progress_factor || null,
    }),
  );
  const tagSources = await Promise.all(
    (
      [
        ['data/l10n_cl_chart_data.xml', null],
        ['data/account_tax_tags_data.xml', 'CL'],
      ] as const
    ).map(async ([file, country]) => ({ country, doc: await readXml(file) })),
  );
  const tags: Record<string, unknown>[] = [];
  for (const { country, doc } of tagSources) {
    for (const record of findAll(doc, 'record')) {
      if (record.attrs.model !== 'account.account.tag') continue;
      const countryRef = refField(record, 'country_id');
      tags.push({
        xmlid: record.attrs.id,
        name: translated(textField(record, 'name'), textField(record, 'name@es_419')),
        applicability: textField(record, 'applicability') ?? null,
        countryCode: countryRef ? countryRef.split('.')[1]!.toUpperCase() : country,
      });
    }
  }
  const bundle = {
    provenance,
    counts: {
      accounts: accounts.length,
      taxGroups: taxGroups.length,
      taxes: taxes.length,
      repartitionLines: taxes.reduce(
        (sum, tax) => sum + (tax.repartitionLines as unknown[]).length,
        0,
      ),
      fiscalPositions: fiscalPositions.length,
      fiscalPositionAccountMappings: fiscalPositions.reduce(
        (sum, fp) => sum + (fp.accountMappings as unknown[]).length,
        0,
      ),
      depreciationModels: depreciationModels.length,
      tags: tags.length,
    },
    accounts,
    taxGroups,
    taxes,
    fiscalPositions,
    depreciationModels,
    tags,
  };
  if (
    bundle.counts.accounts !== 211 ||
    bundle.counts.taxGroups !== 5 ||
    bundle.counts.taxes !== 27 ||
    bundle.counts.repartitionLines !== 108 ||
    bundle.counts.fiscalPositions !== 13 ||
    bundle.counts.fiscalPositionAccountMappings !== 12 ||
    bundle.counts.depreciationModels !== 4 ||
    bundle.counts.tags !== 53
  ) {
    throw new Error('chart bundle counts drifted: ' + JSON.stringify(bundle.counts));
  }
  await writeBundle('chart-bundle.json', bundle);
}
