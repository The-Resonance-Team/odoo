/** Pure comparison of two catalog snapshots against source-backed concept evidence. */

import type { CatalogSnapshot } from './catalog';
import type { TargetPair } from './config';
import { CAVEATS, bySource, CONCEPT_MAPPINGS } from './mappings';
import { comparePhysical, UNEXAMINED_PROPERTIES } from './physical';
import { relationName } from './relation';

type MappingLike = {
  readonly schema: string;
  readonly source: string;
  readonly target: string;
  readonly idColumn?: string;
  readonly evidence: ReadonlyArray<string>;
  readonly notes: ReadonlyArray<string>;
};

export interface ComparisonInput {
  readonly reference: CatalogSnapshot;
  readonly rewrite: CatalogSnapshot;
  readonly targets: TargetPair;
  readonly capturedAt?: string;
}

export interface ConceptComparison {
  readonly source: string | null;
  readonly target: string | null;
  readonly concept: string | null;
  readonly status: 'mapped' | 'unknown';
  readonly physical: 'differs' | 'absent' | 'unknown' | 'unmatched';
  readonly differences: ReadonlyArray<string>;
  readonly evidence: ReadonlyArray<string>;
}

export interface ComparisonReport {
  readonly reportVersion: 'comparison-report-v1';
  readonly parity: {
    readonly status: 'not-established';
    readonly reason: string;
  };
  readonly provenance: {
    readonly tool: string;
    readonly catalogQuerySet: string;
    readonly catalogClient: 'bun-sql';
    readonly targets: ReadonlyArray<{
      role: string;
      host: string;
      port: number;
      database: string;
      baselineOptIn: boolean;
    }>;
    readonly mappingEvidence: ReadonlyArray<string>;
    readonly capturedAt: string | null;
  };
  readonly servers: {
    readonly reference: { readonly version: string; readonly database: string };
    readonly rewrite: { readonly version: string; readonly database: string };
    readonly versionsEqual: boolean;
  };
  readonly objects: {
    readonly reference: {
      readonly tables: number;
      readonly columns: number;
      readonly constraints: number;
    };
    readonly rewrite: {
      readonly tables: number;
      readonly columns: number;
      readonly constraints: number;
    };
    readonly unmappedReferenceRelations: ReadonlyArray<string>;
    readonly unmappedRewriteRelations: ReadonlyArray<string>;
    readonly physicalDifferenceCount: number;
    readonly physicalUnknownCount: number;
  };
  readonly concepts: ReadonlyArray<ConceptComparison>;
  readonly unexaminedProperties: typeof UNEXAMINED_PROPERTIES;
  readonly caveats: typeof CAVEATS;
  readonly performance: {
    readonly status: 'not-evaluated';
    readonly experiments: ReadonlyArray<never>;
    readonly reason: string;
  };
  readonly summary: string;
}

function tableNames(snapshot: CatalogSnapshot): Set<string> {
  return new Set(snapshot.tables.map((table) => relationName(table.schema, table.name)));
}

function evidenceFor(
  mapping: MappingLike,
  differences: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const tags = new Set(mapping.notes.filter((tag) => tag !== 'bigint-id'));
  if (differences.some((item) => item.includes('(evidenced generated ID)'))) {
    tags.add('bigint-id');
  }
  return [
    ...mapping.evidence,
    ...[...tags].flatMap((tag) =>
      CAVEATS.filter((caveat) => caveat.tag === tag).flatMap((caveat) => caveat.evidence),
    ),
  ]
    .filter((item, index, all) => all.indexOf(item) === index)
    .sort();
}

function summaryOf(report: ComparisonReport): string {
  const mapped = report.concepts.filter((concept) => concept.status === 'mapped');
  const unknown = report.concepts.length - mapped.length;
  const count = (status: string): number =>
    mapped.filter((concept) => concept.physical === status).length;
  return [
    'Schema comparison: catalog metadata only; parity is not established.',
    `Reference ${report.servers.reference.version} (${report.servers.reference.database}); ` +
      `rewrite ${report.servers.rewrite.version} (${report.servers.rewrite.database}).`,
    `Tables ${report.objects.reference.tables} / ${report.objects.rewrite.tables}; ` +
      `mapped ${mapped.length}, unknown ${unknown}, physical differences ${count('differs')}, ` +
      `physical unknown ${count('unknown')}, absent ${count('absent')}.`,
    'Caveats: generated BigInt IDs, intentional renames, inheritance facets, partial addon profiles.',
    `Unexamined: ${report.unexaminedProperties.join(', ')}; complete physical equality is never claimed.`,
    `Performance: ${report.performance.status} (${report.performance.reason}).`,
  ].join('\n');
}

export function compareSchemas(input: ComparisonInput): ComparisonReport {
  const mappings = bySource(CONCEPT_MAPPINGS);
  const sourceTables = tableNames(input.reference);
  const targetTables = tableNames(input.rewrite);
  const concepts: ConceptComparison[] = [];
  const matchedTargets = new Set<string>();
  const matchedSources = new Set<string>();

  for (const mapping of CONCEPT_MAPPINGS) {
    const source = relationName(mapping.schema, mapping.source);
    const target = relationName(mapping.schema, mapping.target);
    if (!sourceTables.has(source) && !targetTables.has(target)) continue;
    matchedSources.add(source);
    matchedTargets.add(target);
    const physical = comparePhysical(input.reference, input.rewrite, mapping);
    concepts.push({
      source,
      target,
      concept: mapping.concept,
      status: 'mapped',
      physical: physical.status,
      differences: physical.differences,
      evidence: evidenceFor(mapping, physical.differences),
    });
  }

  const unmatched = (side: 'source' | 'target', relation: string): ConceptComparison => ({
    source: side === 'source' ? relation : null,
    target: side === 'target' ? relation : null,
    concept: null,
    status: 'unknown',
    physical: 'unmatched',
    differences: ['no source-backed mapping evidence in this documented schema'],
    evidence: [],
  });
  for (const source of sourceTables) {
    if (!mappings.has(source)) concepts.push(unmatched('source', source));
  }
  for (const target of targetTables) {
    if (!matchedTargets.has(target)) concepts.push(unmatched('target', target));
  }
  concepts.sort((a, b) =>
    `${a.source ?? ''}${a.target ?? ''}`.localeCompare(`${b.source ?? ''}${b.target ?? ''}`),
  );

  const evidence = [
    ...new Set([
      ...CONCEPT_MAPPINGS.flatMap((mapping) => mapping.evidence),
      ...CAVEATS.flatMap((caveat) => caveat.evidence),
    ]),
  ].sort();
  const counts = (
    snapshot: CatalogSnapshot,
  ): { tables: number; columns: number; constraints: number } => ({
    tables: snapshot.tables.length,
    columns: snapshot.columns.length,
    constraints: snapshot.constraints.length,
  });

  const report: ComparisonReport = {
    reportVersion: 'comparison-report-v1',
    parity: {
      status: 'not-established',
      reason: 'Catalog similarity does not establish data import, addon, or behavior parity.',
    },
    provenance: {
      tool: 'packages/pkg-db/comparison',
      catalogClient: 'bun-sql',
      catalogQuerySet:
        input.reference.querySet === input.rewrite.querySet
          ? input.reference.querySet
          : `${input.reference.querySet}/${input.rewrite.querySet}`,
      targets: [input.targets.reference, input.targets.rewrite].map((target) => ({
        role: target.role,
        host: target.host,
        port: target.port,
        database: target.database,
        baselineOptIn: target.baselineOptIn,
      })),
      mappingEvidence: evidence,
      capturedAt: input.capturedAt ?? null,
    },
    servers: {
      reference: {
        version: input.reference.serverVersion,
        database: input.reference.database,
      },
      rewrite: {
        version: input.rewrite.serverVersion,
        database: input.rewrite.database,
      },
      versionsEqual: input.reference.serverVersion === input.rewrite.serverVersion,
    },
    objects: {
      reference: counts(input.reference),
      rewrite: counts(input.rewrite),
      unmappedReferenceRelations: [...sourceTables]
        .filter((name) => !matchedSources.has(name))
        .sort(),
      unmappedRewriteRelations: [...targetTables]
        .filter((name) => !matchedTargets.has(name))
        .sort(),
      physicalDifferenceCount: concepts.filter((concept) => concept.physical === 'differs').length,
      physicalUnknownCount: concepts.filter((concept) => concept.physical === 'unknown').length,
    },
    concepts,
    unexaminedProperties: UNEXAMINED_PROPERTIES,
    caveats: CAVEATS,
    performance: {
      status: 'not-evaluated',
      experiments: [],
      reason: 'No workload or measurement was supplied; no optimization is proposed.',
    },
    summary: '',
  };
  return { ...report, summary: summaryOf(report) };
}
