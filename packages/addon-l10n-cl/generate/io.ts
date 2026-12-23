// Shared input/output helpers for the one-off l10n_cl bundle generators.
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseXml, type XmlNode } from './xml';

export const odooRoot = process.env.ODOO_OLD ?? '/home/xiro/workspace/odoo-rewrite/odoo-old';
export const l10nDir = resolve(odooRoot, 'addons/l10n_cl');
const outDir = resolve(import.meta.dir, '../lib');

export const readText = (relPath: string): Promise<string> =>
  Bun.file(resolve(l10nDir, relPath)).text();

export const readCsv = async (relPath: string): Promise<Record<string, string>[]> =>
  toObjects(parseCsv(await readText(relPath)));

export const readXml = async (relPath: string): Promise<XmlNode> =>
  parseXml(await readText(relPath));

export async function writeBundle(name: string, value: unknown): Promise<void> {
  await Bun.write(resolve(outDir, name), JSON.stringify(value, null, 2) + '\n');
}

export interface Translated {
  readonly en_US?: string;
  readonly es_419?: string;
}

export const translated = (value: string | undefined, es: string | undefined): Translated | null =>
  value === undefined ? null : { en_US: value, ...(es === undefined ? {} : { es_419: es }) };

export const splitList = (value: string | undefined): string[] =>
  value ? value.split(',').filter((entry) => entry !== '') : [];

export const boolOrNull = (value: string | undefined): boolean | null =>
  value === 'True' ? true : value === 'False' ? false : null;

export const numberOrNull = (value: string | undefined): number | null =>
  value === undefined || value === '' ? null : Number(value);

export function fieldNodes(record: XmlNode): Map<string, XmlNode[]> {
  const fields = new Map<string, XmlNode[]>();
  for (const child of record.children) {
    if (child.tag !== 'field') continue;
    const name = child.attrs.name ?? '';
    const list = fields.get(name) ?? [];
    list.push(child);
    fields.set(name, list);
  }
  return fields;
}

export const textField = (record: XmlNode, name: string): string | undefined => {
  const node = fieldNodes(record).get(name)?.[0];
  return node === undefined ? undefined : node.text.trim();
};

export const refField = (record: XmlNode, name: string): string | undefined =>
  fieldNodes(record).get(name)?.[0]?.attrs.ref;

export const nestedRecords = (record: XmlNode, name: string): XmlNode[] =>
  (fieldNodes(record).get(name) ?? []).flatMap((node) =>
    node.children.filter((child) => child.tag === 'record'),
  );
