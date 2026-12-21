import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { checkFields } from './web.fields';
import { matchesDomain, toIdList } from './web.mappers';
import { orderRecords, paginate } from './web.records';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** One field's read configuration: web_read/web_search_read specification values. */
type FieldSpec = Readonly<Record<string, unknown>>;

/** The domain argument: args[0] for search-like calls, kwargs.domain for orm_plugin. */
export function domainOf(
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): unknown {
  const value = args[0] ?? kwargs.domain;
  if (value !== undefined && value !== null && value !== false && !Array.isArray(value)) {
    throw new BadRequestException('domain must be a list');
  }
  return value;
}

/** Whether the domain has a condition on the active field (any nesting). */
function mentionsActive(domain: unknown): boolean {
  return (
    Array.isArray(domain) &&
    domain.some((term) => Array.isArray(term) && term.length > 0 && term[0] === 'active')
  );
}

/**
 * Odoo's implicit active filter (odoo/orm/models.py _search): inactive records
 * are hidden unless the context disables active_test or the domain asks for
 * the active field itself.
 */
function activeFilterApplies(
  descriptor: ModelDescriptor,
  domain: unknown,
  context: unknown,
): boolean {
  if (!('active' in descriptor.fields)) return false;
  if (
    typeof context === 'object' &&
    context !== null &&
    'active_test' in context &&
    !(context as Record<string, unknown>).active_test
  ) {
    return false;
  }
  return !mentionsActive(domain);
}

export async function matchingRecords(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  domain: unknown,
  context?: unknown,
): Promise<OrmRecord[]> {
  // Evaluate the domain once even without records, so an unsupported
  // operator is a 400 instead of a silently empty result.
  matchesDomain({}, domain);
  const activeOnly = activeFilterApplies(descriptor, domain, context);
  const records = [...(await descriptor.load(prisma)).values()];
  return records.filter(
    (record) => matchesDomain(record, domain) && (!activeOnly || record.active !== false),
  );
}

/**
 * The specification argument of web_read/web_search_read: a dict of field
 * name to a (possibly empty) configuration dict.
 * Odoo 20: addons/web/models/models.py, web_read() docstring (specification).
 */
function validateSpecification(value: unknown): Record<string, FieldSpec> {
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

/**
 * web_read(specification): a structured read of the recordset.
 * Odoo 20: addons/web/models/models.py:362.
 */
export async function webRead(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  specValue: unknown,
): Promise<OrmRecord[]> {
  const ids = toIdList(idsValue);
  const specification = validateSpecification(specValue);
  const names = Object.keys(specification);
  // Odoo reads the fields first, so an unknown field fails even with no records.
  checkFields(names, descriptor.fields, descriptor.model);
  // Odoo's id-only shortcut returns every requested id without loading it.
  if (names.length === 0 || (names.length === 1 && names[0] === 'id')) {
    return ids.map((id) => ({ id: Number(id) }));
  }
  const records = await descriptor.load(prisma, ids);
  return ids.flatMap((id) => {
    const record = records.get(id);
    return record === undefined ? [] : [projectSpecification(record, specification, descriptor)];
  });
}

/** A numeric argument: Odoo's int|None parameters, where false means "unset". */
function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

/**
 * web_search_read(domain, specification, offset, limit, order, count_limit):
 * a search followed by a structured read, with Odoo's length algorithm.
 * Odoo 20: addons/web/models/models.py:130 (web_search_read) and
 * _format_web_search_read_results (lines 155-172).
 */
export async function webSearchRead(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<{ length: number; records: OrmRecord[] }> {
  const specification = validateSpecification(args[1] ?? kwargs.specification);
  checkFields(Object.keys(specification), descriptor.fields, descriptor.model);
  const domain = domainOf(args, kwargs);
  const offset = numberOrUndefined(args[2] ?? kwargs.offset) ?? 0;
  const limit = numberOrUndefined(args[3] ?? kwargs.limit);
  // A false order (the client's "default") falls back to the model's _order.
  const orderValue = args[4] ?? kwargs.order;
  const order =
    typeof orderValue === 'string' && orderValue.trim() !== '' ? orderValue : descriptor.order;
  const countLimit = numberOrUndefined(args[5] ?? kwargs.count_limit);

  const records = await matchingRecords(prisma, descriptor, domain, kwargs.context);
  const page = paginate(orderRecords(records, order), limit, offset);
  const values = page.map((record) => projectSpecification(record, specification, descriptor));
  if (values.length === 0) return { length: 0, records: [] };

  const currentLength = values.length + offset;
  const limitReached = limit !== undefined && values.length === limit;
  const countLimitReached =
    countLimit !== undefined && countLimit > 0 && countLimit <= currentLength;
  const context = kwargs.context;
  const forceSearchCount =
    typeof context === 'object' &&
    context !== null &&
    Boolean((context as Record<string, unknown>).force_search_count);
  // Odoo: if limit and ((limit_reached and not count_limit_reached) or force_search_count).
  if (
    limit !== undefined &&
    limit > 0 &&
    ((limitReached && !countLimitReached) || forceSearchCount)
  ) {
    // search_count(domain, limit=count_limit) over the records already matched.
    const length =
      countLimit !== undefined && countLimit > 0
        ? Math.min(records.length, countLimit)
        : records.length;
    return { length, records: values };
  }
  return { length: currentLength, records: values };
}

export async function nameSearch(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<(number | string)[][]> {
  const nameValue = args[0] ?? kwargs.name;
  const name = typeof nameValue === 'string' ? nameValue : '';
  const operatorValue = args[2] ?? kwargs.operator;
  const operator = typeof operatorValue === 'string' ? operatorValue : 'ilike';
  const limitValue = args[3] ?? kwargs.limit;
  const limit = typeof limitValue === 'number' ? limitValue : 100;
  const records = await matchingRecords(
    prisma,
    descriptor,
    args[1] ?? kwargs.domain,
    kwargs.context,
  );
  const matched =
    name === ''
      ? records
      : records.filter((record) =>
          matchesDomain({ name: record.name }, [['name', operator, name]]),
        );
  const page =
    limit > 0
      ? orderRecords(matched, 'name, id').slice(0, limit)
      : orderRecords(matched, 'name, id');
  return page.map((record) => [
    Number(record.id),
    typeof record.name === 'string' ? record.name : String(record.name ?? ''),
  ]);
}

/**
 * web_name_search(name, domain, operator, limit, specification): name_search
 * plus a structured read of the matched records.
 * Odoo 20: addons/web/models/models.py, web_name_search (lines 60-124).
 */
export async function webNameSearch(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<OrmRecord[]> {
  const specificationValue = args[4] ?? kwargs.specification;
  const pairs = await nameSearch(prisma, descriptor, args, kwargs);
  const values = await webRead(
    prisma,
    descriptor,
    pairs.map(([id]) => id),
    specificationValue,
  );
  if (
    typeof specificationValue === 'object' &&
    specificationValue !== null &&
    !Array.isArray(specificationValue) &&
    'display_name' in specificationValue
  ) {
    // Odoo adds the formatted display name next to the requested fields.
    values.forEach((value, index) => {
      value.__formatted_display_name = value.display_name ?? pairs[index]?.[1] ?? '';
    });
  }
  return values;
}
