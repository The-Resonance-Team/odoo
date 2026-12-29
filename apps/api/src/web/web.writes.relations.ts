import { BadRequestException } from '@nestjs/common';

import { relatedWriteData } from './web.writes.values';

import type { FieldMap } from './web.fields';
import type { WriteClient } from './web.writes';
import type { RelationMutation } from './web.writes.values';
import type { X2ManyCommand } from './web.x2many';

/**
 * The comodel write surface used by many2many CREATE(0) and UPDATE(1)
 * commands: the same field/column maps as ModelWrites, without hooks or policy.
 */
export interface RelationTargetWrites {
  /** The Prisma delegate name, e.g. 'partnerCategory'. */
  readonly prismaModel: string;
  /** Odoo field metadata used to validate command values. */
  readonly fields: FieldMap;
  /** Odoo scalar field -> Prisma scalar column. */
  readonly columns: Readonly<Record<string, string>>;
  /** Odoo many2one field -> Prisma foreign-key column. */
  readonly many2one?: Readonly<Record<string, string>>;
  /** Prisma column values applied on CREATE(0), before the command values. */
  readonly defaults?: Readonly<Record<string, unknown>>;
}

/** Declarative many2many relation: the join table and the comodel to write. */
export interface Many2ManyWrites {
  /** Prisma delegate name of the relation table, e.g. 'partnerCategoryMember'. */
  readonly joinModel: string;
  /** Join column holding the parent record id, e.g. 'partnerId'. */
  readonly joinParentColumn: string;
  /** Join column holding the related record id, e.g. 'categoryId'. */
  readonly joinRelatedColumn: string;
  /** The comodel table and the fields its commands may write. */
  readonly target: RelationTargetWrites;
}

/** The subset of a Prisma delegate the relation engine calls. */
interface RelationDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: { readonly id: true };
  }): Promise<readonly { readonly id: bigint }[]>;
  createMany(args: {
    readonly data: readonly Record<string, unknown>[];
  }): Promise<{ count: number }>;
  updateMany(args: {
    readonly where: Record<string, unknown>;
    readonly data: Record<string, unknown>;
  }): Promise<{ count: number }>;
  deleteMany(args: { readonly where: Record<string, unknown> }): Promise<{ count: number }>;
}

interface RelatedDelegate extends RelationDelegate {
  create(args: {
    readonly data: Record<string, unknown>;
    readonly select: { readonly id: true };
  }): Promise<{ id: bigint }>;
}

function relationDelegateOf(client: WriteClient, name: string, label: string): RelationDelegate {
  const delegate = client[name];
  if (delegate === undefined || delegate === null) {
    throw new BadRequestException(`${label}: Prisma delegate ${name} is missing`);
  }
  return delegate as RelationDelegate;
}

/**
 * Validates that every related id referenced by commands exists in the comodel.
 * Odoo's relation write fails with MissingError on unknown ids; here it is a 400
 * so invalid input never leaves partial relation rows after a rollback.
 */
async function checkRelatedIds(
  target: RelatedDelegate,
  commands: readonly X2ManyCommand[],
  label: string,
): Promise<void> {
  const referenced = new Set<bigint>();
  for (const command of commands) {
    if (
      command.type === 'update' ||
      command.type === 'delete' ||
      command.type === 'unlink' ||
      command.type === 'link'
    ) {
      referenced.add(BigInt(command.id));
    } else if (command.type === 'set') {
      for (const id of command.ids) referenced.add(BigInt(id));
    }
  }
  if (referenced.size === 0) return;
  const rows = await target.findMany({
    where: { id: { in: [...referenced] } },
    select: { id: true },
  });
  const found = new Set(rows.map((row) => row.id));
  const missing = [...referenced].filter((id) => !found.has(id));
  if (missing.length > 0) {
    throw new BadRequestException(
      `${label} references unknown related record id(s) ${missing.map(String).join(', ')}`,
    );
  }
}

/**
 * Applies Odoo 20 many2many command tuples (odoo/orm/commands.py: Command and
 * odoo/orm/fields_relational.py: Many2many.write_batch) to every parent id in
 * the same interactive transaction as the parent create/write.
 * Odoo commands: 0 create+link, 1 update comodel, 2 delete comodel, 3 unlink
 * relation, 4 link relation, 5 clear relations, 6 replace relations.
 */
async function applyRelationCommands(
  tx: WriteClient,
  parentIds: readonly bigint[],
  relation: Many2ManyWrites,
  commands: readonly X2ManyCommand[],
  label: string,
): Promise<void> {
  if (parentIds.length === 0 || commands.length === 0) return;
  const join = relationDelegateOf(tx, relation.joinModel, label);
  const target = relationDelegateOf(tx, relation.target.prismaModel, label) as RelatedDelegate;
  await checkRelatedIds(target, commands, label);

  const linkRows = (relatedIds: readonly bigint[]) => {
    const data = parentIds.flatMap((parentId) =>
      relatedIds.map((relatedId) => ({
        [relation.joinParentColumn]: parentId,
        [relation.joinRelatedColumn]: relatedId,
      })),
    );
    return data.length === 0 ? Promise.resolve() : join.createMany({ data });
  };
  const unlinkRows = (relatedIds: readonly bigint[]) =>
    join.deleteMany({
      where: {
        [relation.joinParentColumn]: { in: [...parentIds] },
        [relation.joinRelatedColumn]: { in: [...relatedIds] },
      },
    });
  const clearRows = () =>
    join.deleteMany({
      where: { [relation.joinParentColumn]: { in: [...parentIds] } },
    });

  const applyOne = async (command: X2ManyCommand): Promise<void> => {
    switch (command.type) {
      case 'create': {
        const data = {
          ...relation.target.defaults,
          ...relatedWriteData(relation.target, command.values, label),
        };
        const row = await target.create({ data, select: { id: true } });
        await linkRows([row.id]);
        break;
      }
      case 'update': {
        const data = relatedWriteData(relation.target, command.values, label);
        if (Object.keys(data).length > 0) {
          await target.updateMany({ where: { id: BigInt(command.id) }, data });
        }
        break;
      }
      case 'delete': {
        const id = BigInt(command.id);
        await unlinkRows([id]);
        await target.deleteMany({ where: { id: { in: [id] } } });
        break;
      }
      case 'unlink':
        await unlinkRows([BigInt(command.id)]);
        break;
      case 'link':
        await linkRows([BigInt(command.id)]);
        break;
      case 'clear':
        await clearRows();
        break;
      case 'set': {
        const ids = [...new Set(command.ids.map((id) => BigInt(id)))];
        await clearRows();
        await linkRows(ids);
        break;
      }
      default: {
        const neverCommand: never = command;
        throw new BadRequestException(
          `${label}: unsupported x2many command ${String(neverCommand)}`,
        );
      }
    }
  };
  // Commands must run in order; chain them instead of parallel execution.
  await commands.reduce((step, command) => step.then(() => applyOne(command)), Promise.resolve());
}

/** Applies every validated many2many field mutation of one create/write call. */
export async function applyWriteRelations(
  tx: WriteClient,
  parentIds: readonly bigint[],
  model: string,
  relations: readonly RelationMutation[],
): Promise<void> {
  await relations.reduce(
    (step, { field, relation, commands }) =>
      step.then(() =>
        applyRelationCommands(tx, parentIds, relation, commands, `${model}.${field}`),
      ),
    Promise.resolve(),
  );
}
