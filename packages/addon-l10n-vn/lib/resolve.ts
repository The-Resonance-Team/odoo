import type { Prisma } from '@prisma/client';

import type { VnTranslatedText } from './bundle';
import { unsupportedReload } from './errors';
import type { MutableCounts, Tx } from './types';

export const jsonText = (value: VnTranslatedText | null | undefined): Prisma.InputJsonValue =>
  (value ?? {}) as Prisma.InputJsonValue;

export function textOf(value: unknown): { en_US?: string; vi_VN?: string } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const rec = value as Record<string, unknown>;
  const out: { en_US?: string; vi_VN?: string } = {};
  if (typeof rec.en_US === 'string') out.en_US = rec.en_US;
  if (typeof rec.vi_VN === 'string') out.vi_VN = rec.vi_VN;
  return out;
}

export function textEqual(stored: unknown, bundle: VnTranslatedText | null | undefined): boolean {
  const a = textOf(stored);
  const b = textOf(bundle ?? null);
  return a.en_US === b.en_US && a.vi_VN === b.vi_VN;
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
 * Resolve one full ExternalIdentifier xmlid. Mirrors the _load_records
 * partition (odoo/orm/models.py:4625+): wrong model throws, dangling
 * (target gone) unlinks and falls through to absent/creation.
 */
export async function resolveModuleXmlid(
  tx: Tx,
  args: {
    readonly module: string;
    readonly name: string;
    readonly expectedModel: string;
    readonly fetchTarget: (id: bigint) => Promise<unknown>;
  },
): Promise<Resolved> {
  const row = await tx.externalIdentifier.findUnique({
    where: { module_name: { module: args.module, name: args.name } },
  });
  if (!row) return { kind: 'absent' };
  if (row.modelName !== args.expectedModel) {
    throw unsupportedReload(
      `xmlid ${args.module}.${args.name} names model ${row.modelName}, expected ${args.expectedModel}`,
    );
  }
  if (row.recordId === null) {
    await tx.externalIdentifier.delete({ where: { id: row.id } });
    return { kind: 'absent' };
  }
  const target = await args.fetchTarget(row.recordId);
  if (target === null) {
    await tx.externalIdentifier.delete({ where: { id: row.id } });
    return { kind: 'absent' };
  }
  return { kind: 'existing', id: row.recordId };
}

/**
 * Resolve a bare template xmlid company-then-root (ChartTemplate.ref,
 * chart_template.py:1273-1276) through ExternalIdentifier.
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
    const resolved = await resolveModuleXmlid(tx, {
      module: 'account',
      name: `${ns}_${args.bareXmlid}`,
      expectedModel: args.expectedModel,
      fetchTarget: args.fetchTarget,
    });
    return resolved.kind === 'existing' ? resolved : null;
  }, Promise.resolve(null));
  return found ?? { kind: 'absent' };
}

export async function createModuleIdentifier(
  tx: Tx,
  counts: { identifiers: number },
  module: string,
  name: string,
  modelName: string,
  recordId: bigint,
): Promise<void> {
  await tx.externalIdentifier.create({
    data: { module, name, modelName, recordId, noUpdate: true },
  });
  counts.identifiers += 1;
}

export async function createIdentifier(
  tx: Tx,
  counts: MutableCounts,
  rootNamespace: string,
  bareXmlid: string,
  modelName: string,
  recordId: bigint,
): Promise<void> {
  await createModuleIdentifier(
    tx,
    counts,
    'account',
    `${rootNamespace}_${bareXmlid}`,
    modelName,
    recordId,
  );
}
