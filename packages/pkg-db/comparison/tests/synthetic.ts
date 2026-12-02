/** Shared synthetic catalog data for pure comparison regressions. */

import { CATALOG_QUERY_SET, parseTargets } from '../../src/comparison';

export const referenceUrl = 'postgresql://ref_user:ref-secret@127.0.0.1:55617/odoo_ref';
export const rewriteUrl = 'postgresql://rw_user:rw-secret@127.0.0.1:55618/odoo_rw';
export const baselineUrl =
  'postgresql://coordinator:baseline-secret@127.0.0.1:55432/odoo_rewrite_stable';
export const pair = parseTargets({
  reference: referenceUrl,
  rewrite: rewriteUrl,
});

export type Row = {
  schema: string;
  table: string;
  name: string;
  dataType?: string;
  notNull?: boolean;
  kind?: string;
  definition?: string;
};
export type Table = { schema: string; name: string; kind: string };

export function snap(
  tables: ReadonlyArray<Table>,
  columns: ReadonlyArray<Row>,
  constraints: ReadonlyArray<Row>,
  version = '17.12',
) {
  return {
    serverVersion: version,
    database: 'fixture',
    querySet: CATALOG_QUERY_SET,
    tables: tables.map((table) => ({
      schema: table.schema,
      name: table.name,
      kind: table.kind,
    })),
    columns: columns.map((column) => ({
      schema: column.schema,
      table: column.table,
      name: column.name,
      dataType: column.dataType ?? 'integer',
      notNull: column.notNull ?? false,
    })),
    constraints: constraints.map((constraint) => ({
      schema: constraint.schema,
      table: constraint.table,
      name: constraint.name,
      kind: constraint.kind ?? 'f',
      definition: constraint.definition ?? '',
    })),
  };
}

export function makeColumn(schema: string, table: string, name: string, dataType = 'integer') {
  return { schema, table, name, dataType, notNull: true };
}

export function makeConstraint(schema: string, table: string, name: string, definition: string) {
  return { schema, table, name, kind: 'f', definition };
}
