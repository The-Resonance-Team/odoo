/**
 * Regenerate the l10n_ci deployment data and report structure from a pinned
 * odoo-old checkout.
 *
 *   bun run packages/addon-l10n-ci/generate/index.ts
 *
 * ODOO_CI_DIR points at addons/l10n_ci when the checkout is not an odoo-old
 * directory next to the repository. The generated JSON is committed; nothing
 * reads odoo-old at runtime.
 */
import { resolve } from 'node:path';

import { generateBundle } from './bundle';
import { generateReport } from './report';

const addonDir =
  process.env.ODOO_CI_DIR ?? resolve(import.meta.dir, '../../../../odoo-old/addons/l10n_ci');
const libDir = resolve(import.meta.dir, '../lib');

await generateBundle(addonDir, resolve(libDir, 'bundle.json'));
await generateReport(addonDir, resolve(libDir, 'report-bundle.json'));
