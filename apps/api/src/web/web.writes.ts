import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { webRead } from './web.orm.reads';
import { copyValues } from './web.writes.copy';
import { createIn, delegateOf, inTransaction, prismaOver, writeIn } from './web.writes.engine';
import { authorizeWriteAccess } from './web.writes.policy';
import { idList, recordValues } from './web.writes.values';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';
import type { Many2ManyWrites, One2ManyWrites } from './web.writes.relations';
import type { WritePolicy } from './web.writes.policy';
import type { WriteContext } from './web.writes.context';
export type { WritePolicy } from './web.writes.policy';

/** A Prisma client or transaction client, addressed by delegate name. */
export type WriteClient = Record<string, unknown>;

/**
 * The write surface of one Odoo model: the Odoo field to Prisma column maps,
 * the declarative x2many relations, and the hooks that keep stored computed
 * columns in sync.
 */
export interface ModelWrites {
  /** The Prisma delegate name, e.g. 'partner'. */
  readonly prismaModel: string;
  /** Odoo scalar field -> Prisma scalar column. */
  readonly columns: Readonly<Record<string, string>>;
  /** Odoo translated char/text field -> Prisma Json column, written as { en_US: value }. */
  readonly translatedColumns?: Readonly<Record<string, string>>;
  /** Odoo many2one field -> Prisma foreign-key column. */
  readonly many2one: Readonly<Record<string, string>>;
  /** Prisma column values applied on create, before the client values. */
  readonly defaults: Readonly<Record<string, unknown>>;
  /** DB-derived defaults for create and default_get (which tolerates missing refs). */
  readonly defaultValues?: (
    tx: WriteClient,
    values: Record<string, unknown>,
    mode: 'create' | 'default_get',
    sessionUserId?: bigint,
  ) => Promise<Record<string, unknown>>;
  /** DB-derived defaults (keyed by Prisma column) may satisfy required fields on create. */
  readonly derivedRequiredFields?: boolean;
  /** Model-specific value validation, run before any SQL on create and write. */
  readonly validateValues?: (values: Record<string, unknown>) => void;
  /** Odoo many2many field -> relation descriptor. Fields absent here reject commands. */
  readonly many2many?: Readonly<Record<string, Many2ManyWrites>>;
  /** Odoo one2many field -> inverse-FK relation descriptor. */
  readonly one2many?: Readonly<Record<string, One2ManyWrites>>;
  /** Derived Prisma columns for write, after client values are validated. */
  readonly beforeWrite?: (
    tx: WriteClient,
    ids: readonly bigint[],
    values: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
  /** Guard called inside the unlink transaction before deleting records (fail closed). */
  readonly beforeUnlink?: (tx: WriteClient, ids: readonly bigint[]) => Promise<void>;
  /** Maintains the stored computes of a created record, in its transaction. */
  readonly afterCreate?: (
    tx: WriteClient,
    id: bigint,
    values: Record<string, unknown>,
  ) => Promise<void>;
  /** Maintains the stored computes of written records, in their transaction. */
  readonly afterWrite?: (
    tx: WriteClient,
    ids: readonly bigint[],
    values?: Record<string, unknown>,
  ) => Promise<void>;
  /** The group the writer needs; defaults to any authenticated non-public user. */
  readonly policy?: WritePolicy;
}

function writesOf(descriptor: ModelDescriptor): ModelWrites {
  if (descriptor.writes === undefined)
    throw new BadRequestException(`${descriptor.model} is read-only in the rewrite model API`);
  return descriptor.writes;
}

/** create(values): one values dict (or Odoo's one-element list), returns the id. */
export async function create(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  values: unknown,
  sessionUserId?: bigint,
  context?: WriteContext,
): Promise<number> {
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  return Number(
    await inTransaction(prisma, (tx) =>
      createIn(tx, descriptor, writes, values, sessionUserId, context),
    ),
  );
}

/** write(ids, values): updates every id with the same values, returns true. */
export async function write(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  values: unknown,
  sessionUserId?: bigint,
  context?: WriteContext,
): Promise<true> {
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length > 0) {
    await inTransaction(prisma, (tx) => writeIn(tx, descriptor, writes, ids, values, context));
  }
  return true;
}

/** unlink(ids), also behind web_unlink: deletes the records, returns true. */
export async function unlink(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  sessionUserId?: bigint,
): Promise<true> {
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length > 0) {
    await inTransaction(prisma, async (tx) => {
      if (writes.beforeUnlink !== undefined) await writes.beforeUnlink(tx, ids);
      await delegateOf(tx, writes).deleteMany({ where: { id: { in: ids } } });
    });
  }
  return true;
}

/** name_create(name): creates the record by name, returns [id, display_name]. */
export async function nameCreate(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  name: unknown,
  sessionUserId?: bigint,
): Promise<[number, string]> {
  if (typeof name !== 'string') {
    throw new BadRequestException('name_create expects a name string');
  }
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  return inTransaction(prisma, async (tx) => {
    const id = await createIn(tx, descriptor, writes, { name }, sessionUserId);
    const records = await descriptor.load(prismaOver(tx), [id]);
    const displayName = records.get(id)?.display_name;
    return [Number(id), typeof displayName === 'string' ? displayName : name];
  });
}

/** copy(ids, default?): duplicates writable fields through create (Odoo 20: models.py copy). */
export async function copy(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  defaultValue: unknown,
  sessionUserId?: bigint,
): Promise<number | number[]> {
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length === 0) {
    throw new BadRequestException('copy expects at least one id');
  }
  const defaults =
    defaultValue === undefined || defaultValue === null || defaultValue === false
      ? {}
      : recordValues(defaultValue);
  const createdIds = await ids.reduce(async (step, id) => {
    const previous = await step;
    const createdId = await inTransaction(prisma, async (tx) => {
      const records = await descriptor.load(prismaOver(tx), [id]);
      const source = records.get(id);
      if (source === undefined) {
        throw new BadRequestException(`${descriptor.model} record ${id} not found`);
      }
      const values = copyValues(descriptor, writes, source, defaults);
      return createIn(tx, descriptor, writes, values, sessionUserId);
    });
    return [...previous, Number(createdId)];
  }, Promise.resolve<number[]>([]));
  return createdIds.length === 1 ? createdIds[0] : createdIds;
}

/**
 * web_save(ids, values, specification, next_id?): creates when ids is empty, writes
 * otherwise, then returns the records as web_read projects them.
 * next_id is accepted for Odoo client compatibility but not used by the rewrite.
 * Odoo 20: addons/web/models/models.py:192.
 */
export async function webSave(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  values: unknown,
  specification: unknown,
  sessionUserId?: bigint,
  _nextId?: unknown,
  context?: WriteContext,
): Promise<OrmRecord[]> {
  const writes = writesOf(descriptor);
  await authorizeWriteAccess(prisma, writes.policy, sessionUserId);
  const ids =
    idsValue === undefined || idsValue === null || idsValue === false ? [] : idList(idsValue);
  return inTransaction(prisma, async (tx) => {
    let savedIds: readonly bigint[] = ids;
    if (ids.length === 0) {
      savedIds = [await createIn(tx, descriptor, writes, values, sessionUserId, context)];
    } else {
      await writeIn(tx, descriptor, writes, ids, values, context);
    }
    return webRead(prismaOver(tx), descriptor, savedIds, specification);
  });
}
