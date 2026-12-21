/** Source/output locations shared by the l10n_tw generators. */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;

export const REPO_ROOT = resolve(generatorDir, '../../..');
export const LIB_DIR = resolve(generatorDir, '../lib');

/**
 * The pinned Odoo 20 checkout. Pass its root as the first argument or set
 * ODOO_OLD_ROOT; the default is a sibling ../odoo-old of the repository.
 */
export const ODOO_ROOT = resolve(
  process.argv[2] ?? process.env.ODOO_OLD_ROOT ?? resolve(REPO_ROOT, '../odoo-old'),
);
export const L10N_TW_DIR = resolve(ODOO_ROOT, 'addons/l10n_tw');
export const ODOO_COMMIT = '67611077d3ee';

export async function readL10n(relPath: string): Promise<string> {
  return Bun.file(resolve(L10N_TW_DIR, relPath)).text();
}
