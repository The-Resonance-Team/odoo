/** Private physical-shape comparison. Absence of a difference is not complete equality. */

import type { CatalogSnapshot, ColumnMeta, ConstraintMeta, TableMeta } from './catalog';
import { relationName } from './relation';

export const UNEXAMINED_PROPERTIES = [
  'defaults',
  'indexes',
  'check constraints',
  'triggers',
  'rules',
  'RLS policies',
  'constraint names',
  'comments',
  'ownership',
  'grants',
  'partitioning',
  'extension membership',
] as const;

export type PhysicalStatus = 'differs' | 'absent' | 'unknown';

export interface PhysicalMapping {
  readonly schema: string;
  readonly source: string;
  readonly target: string;
  readonly idColumn?: string;
}

export interface PhysicalResult {
  readonly status: PhysicalStatus;
  readonly differences: ReadonlyArray<string>;
}

function tableOf(snapshot: CatalogSnapshot, id: string): TableMeta | undefined {
  return snapshot.tables.find((table) => relationName(table.schema, table.name) === id);
}

function columnsOf(snapshot: CatalogSnapshot, id: string): ReadonlyArray<ColumnMeta> {
  return snapshot.columns.filter((column) => relationName(column.schema, column.table) === id);
}

function constraintsOf(snapshot: CatalogSnapshot, id: string): ReadonlyArray<ConstraintMeta> {
  return snapshot.constraints.filter((item) => relationName(item.schema, item.table) === id);
}

export function comparePhysical(
  reference: CatalogSnapshot,
  rewrite: CatalogSnapshot,
  mapping: PhysicalMapping,
): PhysicalResult {
  const sourceId = relationName(mapping.schema, mapping.source);
  const targetId = relationName(mapping.schema, mapping.target);
  const sourceTable = tableOf(reference, sourceId);
  const targetTable = tableOf(rewrite, targetId);
  const differences = new Set<string>();
  if (!sourceTable || !targetTable) {
    differences.add('mapped table missing from one catalog');
    return { status: 'absent', differences: [...differences] };
  }
  if (sourceTable.kind !== targetTable.kind) {
    differences.add(`kind: ${sourceTable.kind} -> ${targetTable.kind}`);
  }

  const sourceColumns = columnsOf(reference, sourceId);
  const targetColumns = columnsOf(rewrite, targetId);
  if (sourceColumns.length === 0 || targetColumns.length === 0) {
    differences.add('mapped relation has no compared columns');
  }
  const targetByName = new Map(targetColumns.map((column) => [column.name, column]));
  for (const source of sourceColumns) {
    const target = targetByName.get(source.name);
    if (!target) {
      differences.add(`column only in reference: ${source.name}`);
      continue;
    }
    if (source.dataType !== target.dataType) {
      const note =
        source.dataType === 'integer' && target.dataType === 'bigint'
          ? source.name === mapping.idColumn
            ? ' (evidenced generated ID)'
            : ' (identity translation unknown; no ID evidence)'
          : '';
      differences.add(`column ${source.name}: ${source.dataType} -> ${target.dataType}${note}`);
    }
    if (source.notNull !== target.notNull) {
      differences.add(`column ${source.name}: nullability ${source.notNull} -> ${target.notNull}`);
    }
  }
  const sourceNames = new Set(sourceColumns.map((column) => column.name));
  for (const target of targetColumns) {
    if (!sourceNames.has(target.name)) differences.add(`column only in rewrite: ${target.name}`);
  }

  const describe = (constraint: ConstraintMeta): string =>
    `${constraint.kind}|${constraint.definition.replace(/\s+/g, ' ').trim()}`;
  const before = new Set(constraintsOf(reference, sourceId).map(describe));
  const after = new Set(constraintsOf(rewrite, targetId).map(describe));
  for (const item of before) {
    if (!after.has(item)) differences.add(`constraint only in reference: ${item}`);
  }
  for (const item of after) {
    if (!before.has(item)) differences.add(`constraint only in rewrite: ${item}`);
  }

  return {
    status: differences.size === 0 ? 'unknown' : 'differs',
    differences: [...differences].sort(),
  };
}
