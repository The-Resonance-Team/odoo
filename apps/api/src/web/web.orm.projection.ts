import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { checkFields } from './web.fields';
import { toIdList } from './web.mappers';
import { saleOrderLineModel } from './web.models.sale-order-line';
import { projectInvoiceIds } from './web.sale-invoice-links';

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
      descriptor.model === 'sale.order.line' && name === 'invoice_lines'
        ? projectInvoiceIds(config, 'sale.order.line.invoice_lines')(value)
        : field?.type === 'many2one' && config.fields !== undefined
          ? nestedMany2one(value, config, descriptor.model, name)
          : value;
  }
  return result;
}

type LineOrder = { field: 'id' | 'sequence'; descending: boolean };

function lineOrder(order: unknown): LineOrder[] {
  if (order === undefined || order === null || order === false || order === '') return [];
  const message = 'sale.order.order_line: order requires id or sequence with optional ASC or DESC';
  if (typeof order !== 'string') throw new BadRequestException(message);
  return order.split(',').map((term) => {
    const [field, direction = 'ASC', ...extra] = term.trim().split(/\s+/);
    if (
      (field !== 'id' && field !== 'sequence') ||
      extra.length ||
      !/^(asc|desc)$/i.test(direction)
    ) {
      throw new BadRequestException(message);
    }
    return { field, descending: direction.toUpperCase() === 'DESC' };
  });
}

function compareLines(left: OrmRecord, right: OrmRecord, order: LineOrder[]): number {
  for (const { field, descending } of order) {
    const a = left[field];
    const b = right[field];
    if (a === b) continue;
    // The line descriptor maps SQL NULL to false. PostgreSQL sorts it last in ASC.
    const difference = a === false ? 1 : b === false ? -1 : Number(a) - Number(b);
    return descending ? -difference : difference;
  }
  return 0; // Stable sort retains the parent's relation order for remaining ties.
}

/** Project only the selected parent records. */
export async function projectRecords(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  records: readonly OrmRecord[],
  specification: Record<string, FieldSpec>,
): Promise<OrmRecord[]> {
  if (descriptor.model === 'sale.order.line' && specification.invoice_lines) {
    projectInvoiceIds(specification.invoice_lines, 'sale.order.line.invoice_lines');
  }
  const invoiceConfig = descriptor.model === 'sale.order' ? specification.invoice_ids : undefined;
  const invoices = invoiceConfig ? projectInvoiceIds(invoiceConfig) : undefined;
  const values = records.map((record) => {
    const value = projectSpecification(record, specification, descriptor);
    if (invoices) value.invoice_ids = invoices(record.invoice_ids);
    return value;
  });
  const config = specification.order_line;
  if (descriptor.model !== 'sale.order' || !config) return values;
  if (Object.hasOwn(config, 'context')) {
    throw new BadRequestException('sale.order.order_line: context is not yet served');
  }
  const order = lineOrder(config.order);
  const { limit } = config;
  if (limit != null && (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0)) {
    throw new BadRequestException(
      'sale.order.order_line: limit must be a nonnegative safe integer',
    );
  }
  const nested = Object.hasOwn(config, 'fields') ? validateSpecification(config.fields) : undefined;
  if (nested) checkFields(Object.keys(nested), saleOrderLineModel.fields, saleOrderLineModel.model);
  if (nested?.invoice_lines) {
    projectInvoiceIds(nested.invoice_lines, 'sale.order.line.invoice_lines');
  }
  if (!nested && !order.length) return values;
  const relations = values.map((value) => ({ value, lineIds: toIdList(value.order_line) }));
  const ids = [...new Set(relations.flatMap(({ lineIds }) => lineIds))];
  if (!ids.length) return values;

  // One caller-scoped batch for membership and ordering, including uncommitted
  // web_save changes. Only the selected prefix evaluates requested getters.
  const lines = await saleOrderLineModel.load(prisma, ids);
  for (const { value, lineIds } of relations) {
    const owned = lineIds.flatMap((id) => {
      const line = lines.get(id);
      return line && Array.isArray(line.order_id) && line.order_id[0] === value.id ? [line] : [];
    });
    if (order.length) owned.sort((a, b) => compareLines(a, b, order));
    value.order_line = owned.map((line, index) => {
      if (!nested) return line.id;
      return limit == null || index < limit
        ? projectSpecification(line, nested, saleOrderLineModel)
        : { id: line.id };
    });
  }
  return values;
}
