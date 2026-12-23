// Generates lib/document-types.json from l10n_cl's LATAM document type CSV.
import { readCsv, translated, writeBundle } from './io';

export async function generateDocumentTypes(): Promise<void> {
  const rows = (await readCsv('data/l10n_latam.document.type.csv')).map((row) => ({
    xmlid: row.id!,
    sequence: Number(row.sequence),
    code: row.code,
    name: translated(row.name, row['name@es_419']),
    reportName: translated(row.report_name, row['report_name@es_419']),
    internalType: row.internal_type || null,
    docCodePrefix: row.doc_code_prefix || null,
    countryCode: row['country_id/id'] ? row['country_id/id'].split('.')[1]!.toUpperCase() : null,
    l10nClActive: row.l10n_cl_active === 'True',
    active: row.active === 'True',
  }));
  if (rows.length !== 58) throw new Error('document type rows drifted: ' + rows.length);
  await writeBundle('document-types.json', {
    provenance: { source: 'addons/l10n_cl/data/l10n_latam.document.type.csv' },
    rows,
  });
}
