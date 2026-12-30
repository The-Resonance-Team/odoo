import { BadRequestException } from '@nestjs/common';

import { parseOdooDateValue } from './web.writes.dates';
import { describeX2ManyCommand, isNoOpX2ManyCommands, parseX2ManyCommands } from './web.x2many';

import type { FieldMap } from './web.fields';
import type { ModelDescriptor } from './web.models';
import type { ModelWrites } from './web.writes';
import type { RelationTargetWrites, RelationWrites } from './web.writes.relations';
import type { X2ManyCommand } from './web.x2many';

/** An id list argument: positive integer ids only, deduplicated. */
export function idList(value: unknown): bigint[] {
  if (!Array.isArray(value)) throw new BadRequestException('ids must be a list');
  const ids = value.map((item): bigint => {
    if (typeof item === 'bigint' && item > 0n) return item;
    if (typeof item === 'number' && Number.isSafeInteger(item) && item > 0) return BigInt(item);
    throw new BadRequestException(`invalid id ${String(item)}`);
  });
  return [...new Set(ids)];
}

/** One values dictionary, as Odoo's write takes it. */
export function recordValues(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new BadRequestException('values must be an object');
  return value as Record<string, unknown>;
}

/** create also accepts Odoo's one-element list of values. */
export function createValues(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    if (value.length !== 1)
      throw new BadRequestException('batch create is not served by the rewrite model API');
    return recordValues(value[0]);
  }
  return recordValues(value);
}

/** One scalar field value, checked against the Odoo field metadata. */
function scalarValue(
  model: string,
  name: string,
  field: {
    readonly type: string;
    readonly selection?: readonly (readonly [string, string])[];
  },
  value: unknown,
): unknown {
  const label = `${model}.${name}`;
  switch (field.type) {
    case 'char':
    case 'text':
    case 'html':
      if (typeof value !== 'string') throw new BadRequestException(`${label} expects a string`);
      return value;
    case 'boolean':
      if (typeof value !== 'boolean') throw new BadRequestException(`${label} expects a boolean`);
      return value;
    case 'integer':
      if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new BadRequestException(`${label} expects an integer`);
      }
      return value;
    case 'float':
    case 'monetary':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new BadRequestException(`${label} expects a finite number`);
      }
      return value;
    case 'selection': {
      if (typeof value !== 'string') throw new BadRequestException(`${label} expects a string`);
      const selection = field.selection;
      if (selection !== undefined && !selection.some(([key]) => key === value)) {
        throw new BadRequestException(
          `${label} is not one of ${selection.map(([key]) => key).join(', ')}`,
        );
      }
      return value;
    }
    case 'date':
    case 'datetime':
      return parseOdooDateValue(value, model, name, field.type);
    default:
      throw new BadRequestException(`${label}: ${field.type} values are not supported yet`);
  }
}

/** many2one values: false/null clears, an id or [id, name] sets the FK. */
function many2oneValue(model: string, name: string, value: unknown): bigint | null {
  if (value === false || value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  throw new BadRequestException(`${model}.${name} expects an id, [id, name] or false`);
}

/** One validated relation mutation, ready to apply inside the write transaction. */
export interface RelationMutation {
  readonly field: string;
  readonly relation: RelationWrites;
  readonly commands: readonly X2ManyCommand[];
}

/** Validates command values against the comodel's field/column maps. */
export function relatedWriteData(
  target: RelationTargetWrites,
  values: Record<string, unknown>,
  label: string,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    const field = target.fields[name];
    if (field === undefined) {
      throw new BadRequestException(`${label} has no field ${name}`);
    }
    if (field.type === 'one2many' || field.type === 'many2many') {
      throw new BadRequestException(
        `${label}.${name}: ${field.type} values are not supported in relation commands`,
      );
    }
    const translatedColumn = target.translatedColumns?.[name];
    const column = translatedColumn ?? target.columns[name] ?? target.many2one?.[name];
    if (column === undefined) {
      throw new BadRequestException(`${label}.${name} is not writable by the rewrite model API`);
    }
    const emptySelection =
      field.type === 'selection' &&
      target.nullableColumns?.includes(column) &&
      (value === false || value === null);
    const converted =
      translatedColumn !== undefined
        ? { en_US: scalarValue(label, name, field, value) }
        : emptySelection
          ? null
          : field.type === 'many2one'
            ? many2oneValue(label, name, value)
            : scalarValue(label, name, field, value);
    if (target.requiredColumns?.includes(column) && converted === null) {
      throw new BadRequestException(`${label}.${name} is required`);
    }
    data[column] = converted;
  }
  target.validateValues?.(data, values, label);
  return data;
}

/** Validates one parsed command before any SQL is executed. */
function validateRelationCommand(
  command: X2ManyCommand,
  relation: RelationWrites,
  label: string,
): void {
  const target = relation.target;
  const targetLabel = `${target.prismaModel} values for ${label}`;
  switch (command.type) {
    case 'create':
      checkRequiredFields(target.fields, command.values, targetLabel, target.autoFilledFields);
      relatedWriteData(target, command.values, targetLabel);
      return;
    case 'update':
      relatedWriteData(target, command.values, targetLabel);
      return;
    case 'delete':
    case 'unlink':
    case 'link':
    case 'clear':
    case 'set':
      return;
    default: {
      const neverCommand: never = command;
      throw new BadRequestException(`${label}: unsupported command ${String(neverCommand)}`);
    }
  }
}

/** The Prisma column an Odoo writable field maps to, including translated Json columns. */
export function writableColumnOf(writes: ModelWrites, name: string): string | undefined {
  return writes.translatedColumns?.[name] ?? writes.columns[name] ?? writes.many2one[name];
}

/** Validates and converts values plus relation commands before any SQL. */
export function splitWriteValues(
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  values: Record<string, unknown>,
): { readonly data: Record<string, unknown>; readonly relations: readonly RelationMutation[] } {
  writes.validateValues?.(values);
  const data: Record<string, unknown> = {};
  const relations: RelationMutation[] = [];
  for (const [name, value] of Object.entries(values)) {
    const field = descriptor.fields[name];
    if (field === undefined) {
      throw new BadRequestException(`${descriptor.model} has no field ${name}`);
    }
    if (field.type === 'one2many' || field.type === 'many2many') {
      const label = `${descriptor.model}.${name}`;
      const commands = parseX2ManyCommands(value, label);
      if (isNoOpX2ManyCommands(commands)) continue;
      const relation =
        field.type === 'many2many' ? writes.many2many?.[name] : writes.one2many?.[name];
      if (relation === undefined) {
        const described = commands.map(describeX2ManyCommand).join(', ');
        throw new BadRequestException(
          `${label}: x2many command(s) ${described} are not supported yet (requires relation-table metadata)`,
        );
      }
      for (const command of commands) validateRelationCommand(command, relation, label);
      relations.push({ field: name, relation, commands });
      continue;
    }
    const translatedColumn = writes.translatedColumns?.[name];
    const column = writableColumnOf(writes, name);
    if (column === undefined) {
      throw new BadRequestException(
        `${descriptor.model}.${name} is not writable by the rewrite model API`,
      );
    }
    if (translatedColumn !== undefined) {
      // Odoo stores translate=True chars as a JSON dict keyed by language code.
      // The rewrite writes the source en_US key, which resolveTranslatedText reads.
      data[translatedColumn] = { en_US: scalarValue(descriptor.model, name, field, value) };
    } else {
      data[column] =
        field.type === 'many2one'
          ? many2oneValue(descriptor.model, name, value)
          : scalarValue(descriptor.model, name, field, value);
    }
  }
  return { data, relations };
}

/** Validates Odoo values and converts them to Prisma column values. */
export function writeData(
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  values: Record<string, unknown>,
): Record<string, unknown> {
  return splitWriteValues(descriptor, writes, values).data;
}

/** Odoo's required fields: the client must send them on create. */
export function checkRequiredFields(
  fields: FieldMap,
  values: Record<string, unknown>,
  model: string,
  autoFilled: readonly string[] = [],
): void {
  const filled = new Set(autoFilled);
  for (const [name, field] of Object.entries(fields)) {
    if (field.required === true && !filled.has(name) && !(name in values)) {
      throw new BadRequestException(`${model}.${name} is required`);
    }
  }
}

/** Odoo's required fields: the client must send them on create. */
export function checkRequired(descriptor: ModelDescriptor, values: Record<string, unknown>): void {
  checkRequiredFields(descriptor.fields, values, descriptor.model);
}

/**
 * Sanitizes onchange values: keeps only known writable scalar/many2one fields,
 * validated/coerced with the same rules as writes. Unknown and x2many fields
 * are ignored. Returns values in a JSON-safe Odoo-shaped form.
 */
export function sanitizeOnchangeValues(
  descriptor: ModelDescriptor,
  values: unknown,
): Record<string, unknown> {
  if (typeof values !== 'object' || values === null || Array.isArray(values)) {
    return {};
  }
  const writes = descriptor.writes;
  if (writes === undefined) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values as Record<string, unknown>)) {
    const field = descriptor.fields[name];
    if (field === undefined) continue;
    if (field.type === 'one2many' || field.type === 'many2many') continue;
    const column = writableColumnOf(writes, name);
    if (column === undefined) continue;
    if (field.type === 'many2one') {
      const id = many2oneValue(descriptor.model, name, value);
      out[name] = id === null ? false : Number(id);
    } else {
      const checked = scalarValue(descriptor.model, name, field, value);
      out[name] = checked === null ? false : checked instanceof Date ? value : checked;
    }
  }
  return out;
}
