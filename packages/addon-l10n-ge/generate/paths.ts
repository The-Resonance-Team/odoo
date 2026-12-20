import { resolve } from 'node:path';

const generatorDir = import.meta.dir;

/** Repository root (packages/addon-l10n-ge/generate -> ../../..). */
export const REPO_ROOT = resolve(generatorDir, '../../..');

/**
 * The pinned Odoo 20 checkout. The monorepo keeps it next to the repository as
 * ../odoo-old; elsewhere set ODOO_OLD_ROOT (this machine:
 * /home/xiro/workspace/odoo-rewrite/odoo-old).
 */
export function odooOldRoot(): string {
  return process.env.ODOO_OLD_ROOT ?? resolve(REPO_ROOT, '../odoo-old');
}

export function l10nGeDir(): string {
  return resolve(odooOldRoot(), 'addons/l10n_ge');
}

export async function readL10nGe(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nGeDir(), relPath)).text();
}
