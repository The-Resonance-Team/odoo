import type { PrismaService } from '@odoo/pkg-db';

import { applyWriteRelations } from './web.writes.relations';
import { checkRequired, createValues, recordValues, splitWriteValues } from './web.writes.values';

import type { ModelDescriptor } from './web.models';
import type { ModelWrites, WriteClient } from './web.writes';
import type { WriteContext } from './web.writes.context';

/** The subset of a Prisma delegate the generic engine calls. */
export interface WriteDelegate {
  create(args: {
    readonly data: Record<string, unknown>;
    readonly select: { readonly id: true };
  }): Promise<{ id: bigint }>;
  updateMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
    readonly data: Record<string, unknown>;
  }): Promise<{ count: number }>;
  deleteMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
  }): Promise<{ count: number }>;
}

export function delegateOf(client: WriteClient, writes: ModelWrites): WriteDelegate {
  const delegate = client[writes.prismaModel];
  if (delegate === undefined || delegate === null)
    throw new Error(`Prisma delegate ${writes.prismaModel} is missing`);
  return delegate as WriteDelegate;
}

/** Runs a write and its stored-compute hooks in one interactive transaction. */
export async function inTransaction<T>(
  prisma: PrismaService,
  work: (tx: WriteClient) => Promise<T>,
): Promise<T> {
  return prisma.client.$transaction((tx) => work(tx as unknown as WriteClient));
}

/** The PrismaService shape the read engine needs over a transaction client. */
export function prismaOver(tx: WriteClient): PrismaService {
  return { client: tx } as unknown as PrismaService;
}

export async function createIn(
  tx: WriteClient,
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  values: unknown,
  sessionUserId?: bigint,
  context?: WriteContext,
): Promise<bigint> {
  const raw = createValues(values);
  const dynamic = writes.defaultValues
    ? await writes.defaultValues(tx, raw, 'create', sessionUserId)
    : {};
  const forRequired: Record<string, unknown> = { ...raw };
  if (writes.derivedRequiredFields === true) {
    const columns = { ...writes.many2one, ...writes.columns, ...writes.translatedColumns };
    for (const [field, column] of Object.entries(columns)) {
      const value = dynamic[column];
      if (value !== null && value !== undefined && value !== false) forRequired[field] = value;
    }
  }
  checkRequired(descriptor, forRequired);
  const { data, relations } = splitWriteValues(descriptor, writes, raw);
  const row = await delegateOf(tx, writes).create({
    data: { ...writes.defaults, ...dynamic, ...data },
    select: { id: true },
  });
  if (writes.afterCreate !== undefined) await writes.afterCreate(tx, row.id, raw);
  await applyWriteRelations(tx, [row.id], descriptor.model, relations, context);
  return row.id;
}

export async function writeIn(
  tx: WriteClient,
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  ids: readonly bigint[],
  values: unknown,
  context?: WriteContext,
): Promise<void> {
  const raw = recordValues(values);
  const { data, relations } = splitWriteValues(descriptor, writes, raw);
  const derived = writes.beforeWrite !== undefined ? await writes.beforeWrite(tx, ids, raw) : {};
  const updateData = { ...data, ...derived };
  const hasData = Object.keys(updateData).length > 0;
  if (!hasData && relations.length === 0) return;
  if (hasData)
    await delegateOf(tx, writes).updateMany({ where: { id: { in: [...ids] } }, data: updateData });
  if (writes.afterWrite !== undefined) await writes.afterWrite(tx, ids, raw);
  await applyWriteRelations(tx, ids, descriptor.model, relations, context);
}
