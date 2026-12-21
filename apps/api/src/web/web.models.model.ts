import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** The label of a model, translated JSON name falling back to its technical name. */
function modelLabel(name: unknown, technicalName: string): string {
  return resolveTranslatedText(name) ?? technicalName;
}

/**
 * ir.model.display_name_for(models) (ir_model.py): one {id, model,
 * display_name} per requested model that exists, in the requested order.
 */
export async function displayNameFor(
  prisma: PrismaService,
  modelsValue: unknown,
): Promise<OrmRecord[]> {
  const requested = Array.isArray(modelsValue)
    ? modelsValue.filter((model): model is string => typeof model === 'string')
    : [];
  if (requested.length === 0) return [];
  const rows = await prisma.client.modelMetadata.findMany({
    where: { technicalName: { in: requested } },
    select: { id: true, technicalName: true, name: true },
  });
  const byModel = new Map(rows.map((row) => [row.technicalName, row]));
  return requested.flatMap((model) => {
    const row = byModel.get(model);
    if (row === undefined) return [];
    return [{ id: Number(row.id), model, display_name: modelLabel(row.name, row.technicalName) }];
  });
}

/**
 * ir.model.get_available_models() (ir_model.py): the models a properties
 * field can point at, without transient and abstract models.
 */
export async function availableModels(prisma: PrismaService): Promise<OrmRecord[]> {
  const rows = await prisma.client.modelMetadata.findMany({
    select: { id: true, technicalName: true, name: true, isTransient: true, isAbstract: true },
    orderBy: { technicalName: 'asc' },
  });
  return rows
    .filter((row) => !row.isTransient && !row.isAbstract)
    .map((row) => ({
      id: Number(row.id),
      model: row.technicalName,
      display_name: modelLabel(row.name, row.technicalName),
    }));
}

/** ir.model (ir_model.py), served from the ModelMetadata table. */
export const modelModel: ModelDescriptor = {
  model: 'ir.model',
  order: 'model',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Model Description' },
    display_name: { type: 'char', string: 'Display Name' },
    model: { type: 'char', string: 'Model' },
    transient: { type: 'boolean', string: 'Transient Model' },
    abstract: { type: 'boolean', string: 'Abstract Model' },
    state: {
      type: 'selection',
      string: 'Type',
      selection: [
        ['base', 'Base'],
        ['manual', 'Custom'],
      ],
    },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.modelMetadata.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        technicalName: true,
        isTransient: true,
        isAbstract: true,
        state: true,
      },
      orderBy: { technicalName: 'asc' },
    });
    return new Map(
      rows.map((row) => {
        const label = modelLabel(row.name, row.technicalName);
        const record: OrmRecord = {
          id: Number(row.id),
          name: label,
          display_name: label,
          model: row.technicalName,
          transient: row.isTransient ?? false,
          abstract: row.isAbstract ?? false,
          state: row.state ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
