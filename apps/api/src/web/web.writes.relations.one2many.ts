import { BadRequestException } from '@nestjs/common';

import { relatedWriteData } from './web.writes.values';

import { checkRelatedIds, relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';
import type { WriteContext } from './web.writes.context';
import type { One2ManyWrites, RelatedDelegate } from './web.writes.relations.shared';
import type { X2ManyCommand } from './web.x2many';

/** The comodel ids an existing-row command refers to. */
function referencedIds(command: X2ManyCommand): bigint[] {
  switch (command.type) {
    case 'update':
    case 'delete':
    case 'unlink':
    case 'link':
      return [BigInt(command.id)];
    case 'set':
      return command.ids.map((id) => BigInt(id));
    default:
      return [];
  }
}

/**
 * Applies Odoo 20 one2many command tuples (odoo/orm/commands.py: Command and
 * odoo/orm/fields_relational.py:1029-1118, One2many.write_batch) to every
 * parent id in the same interactive transaction as the parent create/write.
 * Affected parent ids include the old and updated parents of referenced rows, so
 * stored totals refresh on both sides of a reparenting command.
 * Odoo commands: 0 create child with inverse to parent, 1 update child,
 * 2 delete child row, 3 unlink (clear inverse), 4 link (set inverse),
 * 5 clear all current children, 6 set (link ids and clear the rest).
 */
export async function applyOne2ManyCommands(
  tx: WriteClient,
  parentIds: readonly bigint[],
  relation: One2ManyWrites,
  commands: readonly X2ManyCommand[],
  label: string,
  context?: WriteContext,
): Promise<void> {
  if (parentIds.length === 0 || commands.length === 0) return;
  const target = relationDelegateOf(tx, relation.comodel, label) as RelatedDelegate;
  await checkRelatedIds(target, commands, label);
  const inverse = relation.inverseColumn;
  const affectedParents = new Set<bigint>(parentIds);
  const overrides = new Map<bigint, Set<string>>();

  const link = async (ids: readonly bigint[], parentId: bigint, command: X2ManyCommand) => {
    const written = relation.resolveLinkIds
      ? await relation.resolveLinkIds(tx, ids, parentId, command, label)
      : ids;
    if (written.length > 0) {
      await target.updateMany({
        where: { id: { in: [...written] } },
        data: { [inverse]: parentId },
      });
    }
  };
  const unlinkRows = (ids: readonly bigint[]) =>
    relation.onDeleteCascade === true
      ? target.deleteMany({ where: { id: { in: [...ids] } } })
      : target.updateMany({ where: { id: { in: [...ids] } }, data: { [inverse]: null } });
  const clearCurrent = (keep: readonly bigint[] = []) => {
    const where = {
      [inverse]: { in: [...parentIds] },
      ...(keep.length > 0 ? { id: { notIn: [...keep] } } : {}),
    };
    return relation.onDeleteCascade === true
      ? target.deleteMany({ where })
      : target.updateMany({ where, data: { [inverse]: null } });
  };

  const resolveData = async (command: X2ManyCommand, data: Record<string, unknown>) =>
    relation.resolveCommandData === undefined
      ? data
      : await relation.resolveCommandData(tx, command, data, label);

  /** Reads stored owners at this point in the immediate command sequence. */
  const collectParents = async (command: X2ManyCommand) => {
    const referenced = referencedIds(command);
    if (referenced.length === 0) return;
    const rows = await target.findMany({
      where: { id: { in: referenced } },
      select: { id: true, [inverse]: true },
    });
    for (const row of rows) {
      const oldParent = row[inverse];
      if (typeof oldParent === 'bigint') affectedParents.add(oldParent);
      else if (typeof oldParent === 'number' && Number.isSafeInteger(oldParent)) {
        affectedParents.add(BigInt(oldParent));
      }
    }
  };

  const recordOverrides = (id: bigint, data: Record<string, unknown>) => {
    const columns = overrides.get(id) ?? new Set<string>();
    for (const column of Object.keys(data)) columns.add(column);
    overrides.set(id, columns);
  };

  const applyOne = async (command: X2ManyCommand): Promise<void> => {
    if (relation.guardCommand !== undefined) {
      await relation.guardCommand(tx, command, parentIds, label, context);
    }
    await collectParents(command);
    switch (command.type) {
      case 'create': {
        const values = await resolveData(
          command,
          relatedWriteData(relation.target, command.values, label),
        );
        await parentIds.reduce(async (step, parentId) => {
          await step;
          const derived = relation.createDefaults
            ? await relation.createDefaults(tx, parentId, values)
            : {};
          const row = await target.create({
            data: { ...relation.target.defaults, ...derived, ...values, [inverse]: parentId },
            select: { id: true },
          });
          recordOverrides(row.id, values);
        }, Promise.resolve());
        break;
      }
      case 'update': {
        const raw = relatedWriteData(relation.target, command.values, label);
        const data = await resolveData(command, raw);
        recordOverrides(BigInt(command.id), { ...raw, ...data });
        if (Object.keys(data).length > 0) {
          await target.updateMany({ where: { id: BigInt(command.id) }, data });
          // UPDATE can move a row outside the selected parents. Read the actual
          // stored inverse after success, within this same transaction.
          if (inverse in data) await collectParents(command);
        }
        break;
      }
      case 'delete': {
        await target.deleteMany({ where: { id: { in: [BigInt(command.id)] } } });
        break;
      }
      case 'unlink':
        await unlinkRows([BigInt(command.id)]);
        break;
      case 'link': {
        const id = BigInt(command.id);
        await parentIds.reduce(
          (step, parentId) =>
            step.then(async () => {
              await link([id], parentId, command);
            }),
          Promise.resolve<void>(undefined),
        );
        break;
      }
      case 'clear':
        await clearCurrent();
        break;
      case 'set': {
        const ids = [...new Set(command.ids.map((id) => BigInt(id)))];
        await clearCurrent(ids);
        if (ids.length > 0) {
          await parentIds.reduce(
            (step, parentId) =>
              step.then(async () => {
                await link(ids, parentId, command);
              }),
            Promise.resolve<void>(undefined),
          );
        }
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
  await commands.reduce((step, command) => step.then(() => applyOne(command)), Promise.resolve());
  if (relation.afterCommands !== undefined) {
    await relation.afterCommands(tx, [...affectedParents], overrides);
  }
}
