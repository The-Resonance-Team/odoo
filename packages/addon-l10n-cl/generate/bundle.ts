/**
 * One-off generator for the Chile (l10n_cl) pure bundles.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cl sources and writes
 * lib/chart-bundle.json, lib/document-types.json, lib/tax-report.json and
 * lib/catalogs.json. Run with Bun from anywhere:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-cl/generate/bundle.ts
 *
 * ODOO_OLD defaults to /home/xiro/workspace/odoo-rewrite/odoo-old. Every
 * generator asserts its expected counts, so source drift fails loudly. See
 * io.ts for the parsing conventions. The JSON is written with JSON.stringify,
 * so run `bun fmt packages/addon-l10n-cl` afterwards to match the repo format.
 */
import { generateCatalogs } from './catalogs';
import { generateChartBundle } from './chart';
import { generateDocumentTypes } from './documents';
import { generateTaxReport } from './report';

await generateChartBundle();
await generateDocumentTypes();
await generateTaxReport();
await generateCatalogs();
process.stdout.write(
  'wrote chart-bundle.json, document-types.json, tax-report.json, catalogs.json\n',
);
