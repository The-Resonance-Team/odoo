import { BadRequestException } from '@nestjs/common';

import { relatedWriteData } from './web.writes.values';
import { applyOne2ManyCommands } from './web.writes.relations.one2many';

import { checkRelatedIds, relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';
import type { WriteContext } from './web.writes.context';
import type { RelationMutation } from './web.writes.values';
import type { X2ManyCommand } from './web.x2many';
import type { Many2ManyWrites, RelatedDelegate } from './web.writes.relations.shared';

export type {
  RelationCommandOverrides,
  Many2ManyWrites,
  One2ManyWrites,
  RelationTargetWrites,
  RelationWrites,
} from './web.writes.relations.shared';

/**
 * Applies Odoo 20 many2many command tuples (odoo/orm/commands.py: Command and
 * odoo/orm/fields_relational.py: Many2many.write_batch) to every parent id in
 * the same interactive transaction as the parent create/write.
 * Odoo commands: 0 create+link, 1 update comodel, 2 delete comodel, 3 unlink
 * relation, 4 link relation, 5 clear relations, 6 replace relations.
 */
async function applyMany2ManyCommands(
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

/** Applies every validated x2many field mutation of one create/write call. */
export async function applyWriteRelations(
  tx: WriteClient,
  parentIds: readonly bigint[],
  model: string,
  relations: readonly RelationMutation[],
  context?: WriteContext,
): Promise<void> {
  await relations.reduce(
    (step, { field, relation, commands }) =>
      step.then(() => {
        const label = `${model}.${field}`;
        return 'joinModel' in relation
          ? applyMany2ManyCommands(tx, parentIds, relation, commands, label)
          : applyOne2ManyCommands(tx, parentIds, relation, commands, label, context);
      }),
    Promise.resolve(),
  );
}
