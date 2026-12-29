import { BadRequestException } from '@nestjs/common';

import { relatedWriteData } from './web.writes.values';

import { checkRelatedIds, relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';
import type { One2ManyWrites, RelatedDelegate } from './web.writes.relations.shared';
import type { X2ManyCommand } from './web.x2many';

/**
 * Applies Odoo 20 one2many command tuples (odoo/orm/commands.py: Command and
 * odoo/orm/fields_relational.py:1029-1118, One2many.write_batch) to every
 * parent id in the same interactive transaction as the parent create/write.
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
): Promise<void> {
  if (parentIds.length === 0 || commands.length === 0) return;
  const target = relationDelegateOf(tx, relation.comodel, label) as RelatedDelegate;
  await checkRelatedIds(target, commands, label);
  const inverse = relation.inverseColumn;

  const link = (ids: readonly bigint[], parentId: bigint) =>
    target.updateMany({ where: { id: { in: [...ids] } }, data: { [inverse]: parentId } });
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

  const applyOne = async (command: X2ManyCommand): Promise<void> => {
    switch (command.type) {
      case 'create': {
        const values = relatedWriteData(relation.target, command.values, label);
        for (const parentId of parentIds) {
          // Odoo's CREATE(0) sets the inverse field to the parent, overriding
          // any inverse value supplied in the command's values dict.
          const derived = relation.createDefaults
            ? // eslint-disable-next-line no-await-in-loop -- created rows depend on command order
              await relation.createDefaults(tx, parentId, values)
            : {};
          // eslint-disable-next-line no-await-in-loop -- created rows depend on command order
          await target.create({
            data: { ...relation.target.defaults, ...derived, ...values, [inverse]: parentId },
            select: { id: true },
          });
        }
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
        await target.deleteMany({ where: { id: { in: [BigInt(command.id)] } } });
        break;
      }
      case 'unlink':
        await unlinkRows([BigInt(command.id)]);
        break;
      case 'link': {
        const id = BigInt(command.id);
        for (const parentId of parentIds) {
          // eslint-disable-next-line no-await-in-loop -- commands run sequentially
          await link([id], parentId);
        }
        break;
      }
      case 'clear':
        await clearCurrent();
        break;
      case 'set': {
        const ids = [...new Set(command.ids.map((id) => BigInt(id)))];
        await clearCurrent(ids);
        for (const parentId of parentIds) {
          // eslint-disable-next-line no-await-in-loop -- commands run sequentially
          if (ids.length > 0) await link(ids, parentId);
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
  if (relation.afterCommands !== undefined) await relation.afterCommands(tx, parentIds);
}
