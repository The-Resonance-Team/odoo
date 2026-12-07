import type { Prisma } from '@prisma/client';

import type { CnTranslatedText } from './bundle';
import { unsupportedReload } from './errors';
import type { MutableCounts, Tx } from './types';

export const jsonText = (value: CnTranslatedText | null | undefined): Prisma.InputJsonValue =>
  (value ?? {}) as Prisma.InputJsonValue;

export function textOf(value: unknown): { en_US?: string; zh_CN?: string } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const rec = value as Record<string, unknown>;
  const out: { en_US?: string; zh_CN?: string } = {};
  if (typeof rec.en_US === 'string') out.en_US = rec.en_US;
  if (typeof rec.zh_CN === 'string') out.zh_CN = rec.zh_CN;
  return out;
}

export function textEqual(stored: unknown, bundle: CnTranslatedText | null | undefined): boolean {
  const a = textOf(stored);
  const b = textOf(bundle ?? null);
  return a.en_US === b.en_US && a.zh_CN === b.zh_CN;
}

export function decEqual(stored: unknown, bundle: string): boolean {
  const a = Number(stored);
  const b = Number(bundle);
  return Number.isFinite(a) && Number.isFinite(b) && a === b;
}

export type Resolved =
  | { readonly kind: 'absent' }
  | { readonly kind: 'existing'; readonly id: bigint };

/**
 * Resolve a bare template xmlid company-then-root (ChartTemplate.ref,
 * chart_template.py:1273-1276) through ExternalIdentifier. Mirrors the
 * _load_records partition (odoo/orm/models.py:4625+): wrong model throws,
 * dangling (target gone) unlinks and falls through to absent/creation.
 */
export async function resolveXmlid(
  tx: Tx,
  args: {
    readonly bareXmlid: string;
    readonly expectedModel: string;
    readonly namespaces: readonly string[];
    readonly fetchTarget: (id: bigint) => Promise<unknown>;
  },
): Promise<Resolved> {
  const found = await args.namespaces.reduce<Promise<Resolved | null>>(async (prior, ns) => {
    const already = await prior;
    if (already !== null) return already;
    const name = `${ns}_${args.bareXmlid}`;
    const row = await tx.externalIdentifier.findUnique({
      where: { module_name: { module: 'account', name } },
    });
    if (!row) return null;
    if (row.modelName !== args.expectedModel) {
      throw unsupportedReload(
        `xmlid account.${name} names model ${row.modelName}, expected ${args.expectedModel}`,
      );
    }
    if (row.recordId === null) {
      await tx.externalIdentifier.delete({ where: { id: row.id } });
      return null;
    }
    const target = await args.fetchTarget(row.recordId);
    if (target === null) {
      await tx.externalIdentifier.delete({ where: { id: row.id } });
      return null;
    }
    return { kind: 'existing', id: row.recordId };
  }, Promise.resolve(null));
  return found ?? { kind: 'absent' };
}

export async function createIdentifier(
  tx: Tx,
  counts: MutableCounts,
  rootNamespace: string,
  bareXmlid: string,
  modelName: string,
  recordId: bigint,
): Promise<void> {
  await tx.externalIdentifier.create({
    data: {
      module: 'account',
      name: `${rootNamespace}_${bareXmlid}`,
      modelName,
      recordId,
      noUpdate: true,
    },
  });
  counts.identifiers += 1;
}
