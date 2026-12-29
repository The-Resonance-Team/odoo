import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

const MODULE_STATES = [
  ['uninstallable', 'Uninstallable'],
  ['uninstalled', 'Not Installed'],
  ['installed', 'Installed'],
  ['to upgrade', 'To be upgraded'],
  ['to remove', 'To be removed'],
  ['to install', 'To be installed'],
] as const;

const MODULE_LICENSES = [
  ['GPL-2', 'GPL Version 2'],
  ['GPL-2 or any later version', 'GPL-2 or later version'],
  ['GPL-3', 'GPL Version 3'],
  ['GPL-3 or any later version', 'GPL-3 or later version'],
  ['AGPL-3', 'Affero GPL-3'],
  ['LGPL-3', 'LGPL Version 3'],
  ['Other OSI approved licence', 'Other OSI Approved License'],
  ['OEEL-1', 'Odoo Enterprise Edition License v1.0'],
  ['OPL-1', 'Odoo Proprietary License v1.0'],
  ['Other proprietary', 'Other Proprietary'],
] as const;

/** ir.module.module (ir_module.py), served from the Addon table. */
export const moduleModel: ModelDescriptor = {
  model: 'ir.module.module',
  order: 'application desc,sequence,name',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Technical Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    shortdesc: { type: 'char', string: 'Module Name' },
    summary: { type: 'char', string: 'Summary' },
    description: { type: 'text', string: 'Description' },
    author: { type: 'char', string: 'Author' },
    maintainer: { type: 'char', string: 'Maintainer' },
    contributors: { type: 'text', string: 'Contributors' },
    website: { type: 'char', string: 'Website' },
    url: { type: 'char', string: 'URL' },
    latest_version: { type: 'char', string: 'Installed Version' },
    published_version: { type: 'char', string: 'Published Version' },
    state: {
      type: 'selection',
      string: 'Status',
      selection: MODULE_STATES.map(([v, l]) => [v, l]),
    },
    category_id: { type: 'many2one', string: 'Category', relation: 'ir.module.category' },
    application: { type: 'boolean', string: 'Application' },
    demo: { type: 'boolean', string: 'Demo Data' },
    sequence: { type: 'integer', string: 'Sequence' },
    auto_install: { type: 'boolean', string: 'Automatic Installation' },
    license: {
      type: 'selection',
      string: 'License',
      selection: MODULE_LICENSES.map(([v, l]) => [v, l]),
    },
    to_buy: { type: 'boolean', string: 'Odoo Enterprise Module' },
    icon: { type: 'char', string: 'Icon URL' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.addon.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        shortdesc: true,
        summary: true,
        description: true,
        author: true,
        maintainer: true,
        contributors: true,
        website: true,
        url: true,
        latestVersion: true,
        publishedVersion: true,
        state: true,
        category: { select: { id: true, name: true } },
        application: true,
        demo: true,
        sequence: true,
        autoInstall: true,
        license: true,
        toBuy: true,
        icon: true,
      },
      orderBy: [{ application: 'desc' }, { sequence: 'asc' }, { name: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const shortdesc = resolveTranslatedText(row.shortdesc) ?? row.name;
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: shortdesc,
          shortdesc,
          summary: resolveTranslatedText(row.summary) ?? false,
          description: resolveTranslatedText(row.description) ?? false,
          author: row.author ?? false,
          maintainer: row.maintainer ?? false,
          contributors: row.contributors ?? false,
          website: row.website ?? false,
          url: row.url ?? false,
          latest_version: row.latestVersion ?? false,
          published_version: row.publishedVersion ?? false,
          state: row.state ?? false,
          category_id: row.category
            ? [Number(row.category.id), resolveTranslatedText(row.category.name) ?? '']
            : false,
          application: row.application ?? false,
          demo: row.demo ?? false,
          sequence: row.sequence ?? 100,
          auto_install: row.autoInstall ?? false,
          license: row.license ?? false,
          to_buy: row.toBuy ?? false,
          icon: row.icon ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
