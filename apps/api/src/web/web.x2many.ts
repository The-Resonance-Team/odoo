import { BadRequestException } from '@nestjs/common';

/**
 * Odoo 20 x2many command opcodes (odoo/orm/commands.py, Command IntEnum).
 * The wire shape is a 3-element tuple: [opcode, id, values_or_ids].
 */
export const X2MANY_COMMAND = {
  CREATE: 0,
  UPDATE: 1,
  DELETE: 2,
  UNLINK: 3,
  LINK: 4,
  CLEAR: 5,
  SET: 6,
} as const;

export type X2ManyCommand =
  | { readonly type: 'create'; readonly values: Record<string, unknown> }
  | { readonly type: 'update'; readonly id: number; readonly values: Record<string, unknown> }
  | { readonly type: 'delete'; readonly id: number }
  | { readonly type: 'unlink'; readonly id: number }
  | { readonly type: 'link'; readonly id: number }
  | { readonly type: 'clear' }
  | { readonly type: 'set'; readonly ids: readonly number[] };

function expectTuple(value: unknown, label: string): readonly [unknown, unknown, unknown] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new BadRequestException(`${label} must be a [command, id, values] tuple`);
  }
  return value as [unknown, unknown, unknown];
}

function expectOpcode(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new BadRequestException(`${label} command opcode must be an integer`);
  }
  if (value < 0 || value > 6) {
    throw new BadRequestException(`${label} has unknown x2many command opcode ${value}`);
  }
  return value;
}

function expectId(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new BadRequestException(`${label} expects a positive integer record id`);
  }
  return value;
}

function expectValues(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException(`${label} expects a values object`);
  }
  return value as Record<string, unknown>;
}

function expectIds(value: unknown, label: string): number[] {
  if (!Array.isArray(value)) {
    throw new BadRequestException(`${label} expects a list of ids`);
  }
  return value.map((item) => expectId(item, label));
}

/**
 * Parses and validates one Odoo x2many command tuple.
 * Returns a typed command; throws BadRequest on malformed input.
 */
export function parseX2ManyCommand(value: unknown, label: string): X2ManyCommand {
  const [rawOp, rawId, rawArg] = expectTuple(value, label);
  const op = expectOpcode(rawOp, label);
  switch (op) {
    case X2MANY_COMMAND.CREATE:
      return { type: 'create', values: expectValues(rawArg, `${label} CREATE`) };
    case X2MANY_COMMAND.UPDATE:
      return {
        type: 'update',
        id: expectId(rawId, `${label} UPDATE`),
        values: expectValues(rawArg, `${label} UPDATE`),
      };
    case X2MANY_COMMAND.DELETE:
      return { type: 'delete', id: expectId(rawId, `${label} DELETE`) };
    case X2MANY_COMMAND.UNLINK:
      return { type: 'unlink', id: expectId(rawId, `${label} UNLINK`) };
    case X2MANY_COMMAND.LINK:
      return { type: 'link', id: expectId(rawId, `${label} LINK`) };
    case X2MANY_COMMAND.CLEAR:
      return { type: 'clear' };
    case X2MANY_COMMAND.SET:
      return { type: 'set', ids: expectIds(rawArg, `${label} SET`) };
    default: {
      // unreachable: expectOpcode guards 0-6
      const neverOp: never = op as never;
      throw new BadRequestException(
        `${label} has unknown x2many command opcode ${String(neverOp)}`,
      );
    }
  }
}

/**
 * Parses an x2many field value as a list of commands.
 * An empty list is accepted (no commands). Non-list values are rejected.
 */
export function parseX2ManyCommands(value: unknown, label: string): readonly X2ManyCommand[] {
  if (!Array.isArray(value)) {
    throw new BadRequestException(`${label} expects a list of x2many commands`);
  }
  return value.map((item) => parseX2ManyCommand(item, label));
}

/** True when the command list carries no relation mutations. */
export function isNoOpX2ManyCommands(commands: readonly X2ManyCommand[]): boolean {
  return commands.length === 0;
}

/**
 * Human name for a parsed command, used in error messages.
 */
export function describeX2ManyCommand(command: X2ManyCommand): string {
  switch (command.type) {
    case 'create':
      return 'CREATE(0)';
    case 'update':
      return `UPDATE(1,id=${command.id})`;
    case 'delete':
      return `DELETE(2,id=${command.id})`;
    case 'unlink':
      return `UNLINK(3,id=${command.id})`;
    case 'link':
      return `LINK(4,id=${command.id})`;
    case 'clear':
      return 'CLEAR(5)';
    case 'set':
      return `SET(6,ids=[${command.ids.join(',')}])`;
  }
}
