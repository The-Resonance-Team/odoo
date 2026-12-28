import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { accessFlagsOf } from '../session/session.access';

import { webRead } from './web.orm.reads';
import { checkRequired, createValues, idList, recordValues, writeData } from './web.writes.values';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** A Prisma client or transaction client, addressed by delegate name. */
export type WriteClient = Record<string, unknown>;

/** Who may write a model: any internal user, an admin, or a system user. */
export type WritePolicy = 'internal' | 'admin' | 'system';

/**
 * The write surface of one Odoo model: the Odoo field to Prisma column maps
 * and the hooks that keep stored computed columns in sync.
 */
export interface ModelWrites {
  /** The Prisma delegate name, e.g. 'partner'. */
  readonly prismaModel: string;
  /** Odoo scalar field -> Prisma scalar column. */
  readonly columns: Readonly<Record<string, string>>;
  /** Odoo many2one field -> Prisma foreign-key column. */
  readonly many2one: Readonly<Record<string, string>>;
  /** Prisma column values applied on create, before the client values. */
  readonly defaults: Readonly<Record<string, unknown>>;
  /** Maintains the stored computes of a created record, in its transaction. */
  readonly afterCreate?: (tx: WriteClient, id: bigint) => Promise<void>;
  /** Maintains the stored computes of written records, in their transaction. */
  readonly afterWrite?: (tx: WriteClient, ids: readonly bigint[]) => Promise<void>;
  /** The group the writer needs; defaults to any authenticated non-public user. */
  readonly policy?: WritePolicy;
}

/** The subset of a Prisma delegate the generic engine calls. */
interface WriteDelegate {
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

function writesOf(descriptor: ModelDescriptor): ModelWrites {
  if (descriptor.writes === undefined) {
    throw new BadRequestException(`${descriptor.model} is read-only in the rewrite model API`);
  }
  return descriptor.writes;
}

function delegateOf(client: WriteClient, writes: ModelWrites): WriteDelegate {
  const delegate = client[writes.prismaModel];
  if (delegate === undefined || delegate === null) {
    throw new Error(`Prisma delegate ${writes.prismaModel} is missing`);
  }
  return delegate as WriteDelegate;
}

/** Runs a write and its stored-compute hooks in one interactive transaction. */
async function inTransaction<T>(
  prisma: PrismaService,
  work: (tx: WriteClient) => Promise<T>,
): Promise<T> {
  return prisma.client.$transaction((tx) => work(tx as unknown as WriteClient));
}

/** The PrismaService shape the read engine needs over a transaction client. */
function prismaOver(tx: WriteClient): PrismaService {
  return { client: tx } as unknown as PrismaService;
}

/**
 * Odoo's write access: a session is required, the public user is refused, and
 * the model policy may additionally require the admin or system group.
 */
async function authorize(
  prisma: PrismaService,
  writes: ModelWrites,
  sessionUserId?: bigint,
): Promise<void> {
  if (sessionUserId === undefined) {
    throw new ForbiddenException('write access requires an authenticated session');
  }
  const access = await accessFlagsOf(prisma, sessionUserId);
  if (access.is_public) {
    throw new ForbiddenException('the public user cannot write records');
  }
  const policy = writes.policy ?? 'internal';
  if (policy === 'admin' && !access.is_admin) {
    throw new ForbiddenException('this write requires the admin group');
  }
  if (policy === 'system' && !access.is_system) {
    throw new ForbiddenException('this write requires the system group');
  }
}

async function createIn(
  tx: WriteClient,
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  values: unknown,
): Promise<bigint> {
  const raw = createValues(values);
  checkRequired(descriptor, raw);
  const data = { ...writes.defaults, ...writeData(descriptor, writes, raw) };
  const row = await delegateOf(tx, writes).create({ data, select: { id: true } });
  if (writes.afterCreate !== undefined) await writes.afterCreate(tx, row.id);
  return row.id;
}

async function writeIn(
  tx: WriteClient,
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  ids: readonly bigint[],
  values: unknown,
): Promise<void> {
  const data = writeData(descriptor, writes, recordValues(values));
  if (Object.keys(data).length === 0) return;
  await delegateOf(tx, writes).updateMany({ where: { id: { in: [...ids] } }, data });
  if (writes.afterWrite !== undefined) await writes.afterWrite(tx, ids);
}

/**
 * create(values): one values dict (or Odoo's one-element list), returns the id.
 * Odoo 20: odoo/orm/models.py, create().
 */
export async function create(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  values: unknown,
  sessionUserId?: bigint,
): Promise<number> {
  const writes = writesOf(descriptor);
  await authorize(prisma, writes, sessionUserId);
  return Number(await inTransaction(prisma, (tx) => createIn(tx, descriptor, writes, values)));
}

/** write(ids, values): updates every id with the same values, returns true. */
export async function write(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  values: unknown,
  sessionUserId?: bigint,
): Promise<true> {
  const writes = writesOf(descriptor);
  await authorize(prisma, writes, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length > 0) {
    await inTransaction(prisma, (tx) => writeIn(tx, descriptor, writes, ids, values));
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
  await authorize(prisma, writes, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length > 0) {
    await inTransaction(prisma, async (tx) => {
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
  await authorize(prisma, writes, sessionUserId);
  return inTransaction(prisma, async (tx) => {
    const id = await createIn(tx, descriptor, writes, { name });
    const records = await descriptor.load(prismaOver(tx), [id]);
    const displayName = records.get(id)?.display_name;
    return [Number(id), typeof displayName === 'string' ? displayName : name];
  });
}

/** Pick source field values that are safe to duplicate through create(). */
function copyValues(
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  source: Record<string, unknown>,
  defaults: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(descriptor.fields)) {
    if (name === 'id' || name === 'display_name') continue;
    if (field.type === 'one2many' || field.type === 'many2many') continue;
    if (field.readonly === true) continue;
    const column = writes.columns[name] ?? writes.many2one[name];
    if (column === undefined) continue;
    if (!(name in source)) continue;
    const value = source[name];
    if (field.type === 'many2one') {
      values[name] = value;
    } else if (field.type === 'boolean') {
      if (typeof value === 'boolean') values[name] = value;
    } else if (field.type === 'integer') {
      if (typeof value === 'number' && Number.isInteger(value)) values[name] = value;
    } else if (
      field.type === 'char' ||
      field.type === 'text' ||
      field.type === 'html' ||
      field.type === 'selection'
    ) {
      if (typeof value === 'string') values[name] = value;
    } else {
      // float/date/datetime etc. are not writable by writeData today; skip.
    }
  }
  for (const [name, value] of Object.entries(defaults)) {
    values[name] = value;
  }
  return values;
}

/**
 * copy(ids, default?): duplicates one record by reading it, stripping
 * non-writable/computed/x2many fields, then creating through the normal path.
 * Odoo 20: odoo/orm/models.py copy(). Minimal: no x2many duplication, no
 * copy_data translation/copy flag handling.
 */
export async function copy(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  defaultValue: unknown,
  sessionUserId?: bigint,
): Promise<number | number[]> {
  const writes = writesOf(descriptor);
  await authorize(prisma, writes, sessionUserId);
  const ids = idList(idsValue);
  if (ids.length === 0) {
    throw new BadRequestException('copy expects at least one id');
  }
  const defaults =
    defaultValue === undefined || defaultValue === null || defaultValue === false
      ? {}
      : recordValues(defaultValue);
  const createdIds: number[] = [];
  for (const id of ids) {
    const createdId = await inTransaction(prisma, async (tx) => {
      const records = await descriptor.load(prismaOver(tx), [id]);
      const source = records.get(id);
      if (source === undefined) {
        throw new BadRequestException(`${descriptor.model} record ${id} not found`);
      }
      const values = copyValues(descriptor, writes, source, defaults);
      return createIn(tx, descriptor, writes, values);
    });
    createdIds.push(Number(createdId));
  }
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
): Promise<OrmRecord[]> {
  const writes = writesOf(descriptor);
  await authorize(prisma, writes, sessionUserId);
  const ids =
    idsValue === undefined || idsValue === null || idsValue === false ? [] : idList(idsValue);
  return inTransaction(prisma, async (tx) => {
    let savedIds: readonly bigint[] = ids;
    if (ids.length === 0) {
      savedIds = [await createIn(tx, descriptor, writes, values)];
    } else {
      await writeIn(tx, descriptor, writes, ids, values);
    }
    return webRead(prismaOver(tx), descriptor, savedIds, specification);
  });
}
