import { BadRequestException } from '@nestjs/common';

import type { FieldMap } from './web.fields';
import type { WriteClient } from './web.writes';
import type { WriteContext } from './web.writes.context';
import type { X2ManyCommand } from './web.x2many';

/**
 * The comodel write surface used by x2many CREATE(0) and UPDATE(1)
 * commands: the same field/column maps as ModelWrites, without hooks or policy.
 */
export interface RelationTargetWrites {
  /** The Prisma delegate name, e.g. 'partnerCategory'. */
  readonly prismaModel: string;
  /** Odoo field metadata used to validate command values. */
  readonly fields: FieldMap;
  /** Odoo scalar field -> Prisma scalar column. */
  readonly columns: Readonly<Record<string, string>>;
  /** Odoo translated char/text field -> Prisma Json column, written as { en_US: value }. */
  readonly translatedColumns?: Readonly<Record<string, string>>;
  /** Odoo many2one field -> Prisma foreign-key column. */
  readonly many2one?: Readonly<Record<string, string>>;
  /** Prisma column values applied on CREATE(0), before the command values. */
  readonly defaults?: Readonly<Record<string, unknown>>;
  /** Prisma columns that cannot be cleared with false/null by command values. */
  readonly requiredColumns?: readonly string[];
  /** Nullable non-translated scalar selections: normalize explicit false/null to null. */
  readonly nullableColumns?: readonly string[];
  /**
   * Odoo fields supplied automatically by the relation engine (inverse FK,
   * createDefaults or target defaults); they are not required in CREATE(0)
   * command values even when field metadata marks them required.
   */
  readonly autoFilledFields?: readonly string[];
  /**
   * Extra validation of one converted command values dict, before any SQL.
   * Receives the converted Prisma columns and the raw Odoo command values.
   */
  readonly validateValues?: (
    data: Record<string, unknown>,
    values: Record<string, unknown>,
    label: string,
  ) => void;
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

/** Columns explicitly written by one2many commands on comodel rows in one call. */
export type RelationCommandOverrides = ReadonlyMap<bigint, ReadonlySet<string>>;

/** Declarative one2many relation: a comodel with an inverse foreign key to the parent. */
export interface One2ManyWrites {
  /** Prisma delegate name of the comodel, e.g. 'partner'. */
  readonly comodel: string;
  /** Inverse foreign-key column on the comodel, e.g. 'parentId'. */
  readonly inverseColumn: string;
  /** The comodel table and the fields its commands may write. */
  readonly target: RelationTargetWrites;
  /**
   * Odoo's inverse with ondelete='cascade': UNLINK(3), CLEAR(5) and SET(6)
   * delete the comodel rows instead of clearing the non-nullable inverse FK
   * (odoo/orm/fields_relational.py:1052-1054, 1056-1060).
   */
  readonly onDeleteCascade?: boolean;
  /**
   * Parent-derived Prisma column defaults for CREATE(0), applied after target
   * defaults and before command values. Throws 400 when a required reference
   * is absent instead of inventing an id.
   */
  readonly createDefaults?: (
    tx: WriteClient,
    parentId: bigint,
    values: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
  /**
   * Guards one command before SQL, after its referenced rows are known to exist.
   * Use this to check the OLD parent state before a mutation or reparenting.
   */
  readonly guardCommand?: (
    tx: WriteClient,
    command: X2ManyCommand,
    parentIds: readonly bigint[],
    label: string,
    context?: WriteContext,
  ) => Promise<void>;
  /** Resolves the converted CREATE(0)/UPDATE(1) column values before SQL. */
  readonly resolveCommandData?: (
    tx: WriteClient,
    command: X2ManyCommand,
    data: Record<string, unknown>,
    label: string,
  ) => Promise<Record<string, unknown>>;
  /** Checks each actual inverse write; may omit source-proven retained LINK no-ops. */
  readonly resolveLinkIds?: (
    tx: WriteClient,
    ids: readonly bigint[],
    parentId: bigint,
    command: X2ManyCommand,
    label: string,
  ) => Promise<readonly bigint[]>;
  /**
   * Refreshes stored computes after every command has run, in the same transaction.
   * Receives both the written parent ids and every old parent touched by commands.
   */
  readonly afterCommands?: (
    tx: WriteClient,
    parentIds: readonly bigint[],
    overrides?: RelationCommandOverrides,
  ) => Promise<void>;
}

/** Either x2many relation shape supported by the declarative engine. */
export type RelationWrites = Many2ManyWrites | One2ManyWrites;

/** The subset of a Prisma delegate the relation engine calls. */
export interface RelationDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly ({ readonly id: bigint } & Record<string, unknown>)[]>;
  createMany(args: {
    readonly data: readonly Record<string, unknown>[];
  }): Promise<{ count: number }>;
  updateMany(args: {
    readonly where: Record<string, unknown>;
    readonly data: Record<string, unknown>;
  }): Promise<{ count: number }>;
  deleteMany(args: { readonly where: Record<string, unknown> }): Promise<{ count: number }>;
}

export interface RelatedDelegate extends RelationDelegate {
  create(args: {
    readonly data: Record<string, unknown>;
    readonly select: { readonly id: true };
  }): Promise<{ id: bigint }>;
}

export function relationDelegateOf(
  client: WriteClient,
  name: string,
  label: string,
): RelationDelegate {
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
export async function checkRelatedIds(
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
