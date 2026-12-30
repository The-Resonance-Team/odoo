import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { checkFields } from './web.fields';
import { toIdList } from './web.mappers';
import { saleOrderLineModel } from './web.models.sale-order-line';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** One field's read configuration: web_read/web_search_read specification values. */
type FieldSpec = Readonly<Record<string, unknown>>;

/**
 * The specification argument of web_read/web_search_read: a dict of field
 * name to a (possibly empty) configuration dict.
 * Odoo 20: addons/web/models/models.py, web_read() docstring (specification).
 */
export function validateSpecification(value: unknown): Record<string, FieldSpec> {
  if (value === undefined || value === null || value === false) {
    throw new BadRequestException('specification is required');
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('specification must be an object');
  }
  for (const [name, config] of Object.entries(value)) {
    if (config === null || typeof config !== 'object' || Array.isArray(config)) {
      throw new BadRequestException(`specification for ${name} must be an object`);
    }
  }
  return value as Record<string, FieldSpec>;
}

/**
 * The many2one branch of web_read: a nested 'fields' spec is answered from the
 * stored [id, display_name] pair; deeper reads of the co-model are not served.
 * Odoo 20: addons/web/models/models.py, web_read() many2one branch (lines 434-463).
 */
function nestedMany2one(value: unknown, config: FieldSpec, model: string, name: string): unknown {
  if (value === false || value === null || value === undefined) return false;
  const id = Array.isArray(value) ? Number(value[0]) : Number(value);
  const displayName = Array.isArray(value) ? value[1] : '';
  const nested = validateSpecification(config.fields);
  const names = Object.keys(nested);
  const unsupported = names.filter((field) => field !== 'id' && field !== 'display_name');
  if (unsupported.length > 0) {
    throw new BadRequestException(
      `${model}.${name}: nested reads of ${unsupported.join(', ')} are not served by the rewrite model API`,
    );
  }
  const result: OrmRecord = { id };
  if (names.includes('display_name')) result.display_name = displayName ?? '';
  return result;
}

/** One record projected per specification, 'id' always included like web_read. */
function projectSpecification(
  record: OrmRecord,
  specification: Record<string, FieldSpec>,
  descriptor: ModelDescriptor,
): OrmRecord {
  const result: OrmRecord = { id: record.id };
  for (const [name, config] of Object.entries(specification)) {
    if (name === 'id') continue;
    const value = record[name] ?? false;
    const field = descriptor.fields[name];
    result[name] =
      field?.type === 'many2one' && config.fields !== undefined
        ? nestedMany2one(value, config, descriptor.model, name)
        : value;
  }
  return result;
}

/** Project only the selected parent records, retaining each relation's stored order. */
export async function projectRecords(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  records: readonly OrmRecord[],
  specification: Record<string, FieldSpec>,
): Promise<OrmRecord[]> {
  const values = records.map((record) => projectSpecification(record, specification, descriptor));
  const config = specification.order_line;
  if (descriptor.model !== 'sale.order' || !config) return values;
  for (const option of ['order', 'limit', 'context']) {
    if (Object.hasOwn(config, option)) {
      throw new BadRequestException(`sale.order.order_line: ${option} is not yet served`);
    }
  }
  if (!Object.hasOwn(config, 'fields')) return values;
  const nested = validateSpecification(config.fields);
  const names = Object.keys(nested);
  checkFields(names, saleOrderLineModel.fields, saleOrderLineModel.model);
  const relations = values.map((value) => ({ value, lineIds: toIdList(value.order_line) }));
  const ids = [...new Set(relations.flatMap(({ lineIds }) => lineIds))];
  if (!ids.length) return values;

  // Use the caller's client, including web_save's uncommitted changes. Recheck
  // membership in case a line moved between the parent and line loads.
  const lines = await saleOrderLineModel.load(prisma, ids);
  relations.forEach(({ value, lineIds }) => {
    value.order_line = lineIds.flatMap((id) => {
      const line = lines.get(id);
      if (!line || !Array.isArray(line.order_id) || line.order_id[0] !== value.id) return [];
      return [projectSpecification(line, nested, saleOrderLineModel)];
    });
  });
  return values;
}
