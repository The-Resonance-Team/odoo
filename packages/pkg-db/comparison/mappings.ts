/** Source-backed concept evidence. A mapping is not a claim of physical or behavioral parity. */

import { relationName } from './relation';

export type DifferenceTag =
  | 'bigint-id'
  | 'intentional-naming'
  | 'inheritance-facet'
  | 'partial-addon-profile';

export interface ConceptMapping {
  readonly schema: string;
  readonly source: string;
  readonly target: string;
  readonly concept: string;
  readonly evidence: ReadonlyArray<string>;
  readonly notes: ReadonlyArray<DifferenceTag>;
  /** Only this evidenced identity column may be described as a generated BigInt ID. */
  readonly idColumn?: string;
}

export interface Caveat {
  readonly tag: DifferenceTag | 'behavior-not-established' | 'schema-scope';
  readonly statement: string;
  readonly evidence: ReadonlyArray<string>;
}

/** Each row cites an existing, committed source map; no mapping is inferred from table names. */
export const CONCEPT_MAPPINGS: ReadonlyArray<ConceptMapping> = [
  {
    schema: 'public',
    source: 'res_company',
    target: 'Company',
    concept: 'company',
    evidence: ['packages/pkg-db/docs/schema-foundation-map.md:13'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'res_partner',
    target: 'Partner',
    concept: 'partner',
    evidence: ['packages/pkg-db/docs/schema-foundation-map.md:14'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'res_users',
    target: 'User',
    concept: 'user',
    evidence: ['packages/pkg-db/docs/schema-foundation-map.md:18', 'docs/DIFF.md:430'],
    notes: ['bigint-id', 'intentional-naming'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'res_groups',
    target: 'Role',
    concept: 'access role',
    evidence: ['packages/pkg-db/docs/schema-foundation-map.md:20'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'res_country',
    target: 'Country',
    concept: 'country',
    evidence: ['packages/pkg-db/docs/schema-foundation-map.md:23'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'uom_uom',
    target: 'UnitOfMeasure',
    concept: 'unit of measure',
    evidence: ['packages/pkg-db/docs/schema-uom-map.md:14'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'product_template',
    target: 'ProductTemplate',
    concept: 'product template',
    evidence: ['packages/pkg-db/docs/schema-product-map.md:31'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'product_product',
    target: 'ProductVariant',
    concept: 'product variant',
    evidence: [
      'packages/pkg-db/docs/schema-product-map.md:18-22',
      'packages/pkg-db/docs/schema-product-map.md:32',
    ],
    notes: ['bigint-id', 'inheritance-facet'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'utm_campaign',
    target: 'UtmCampaign',
    concept: 'UTM campaign',
    evidence: ['packages/pkg-db/docs/schema-utm-map.md:33'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'utm_tag_rel',
    target: 'UtmTagRel',
    concept: 'UTM tag membership',
    evidence: [
      'packages/pkg-db/docs/schema-utm-map.md:38',
      'packages/pkg-db/docs/schema-utm-map.md:58-68',
    ],
    notes: ['intentional-naming'],
  },
  {
    schema: 'public',
    source: 'stock_location',
    target: 'StockLocation',
    concept: 'stock location',
    evidence: ['packages/pkg-db/docs/schema-stock-map.md:44'],
    notes: ['bigint-id'],
    idColumn: 'id',
  },
  {
    schema: 'public',
    source: 'ir_actions',
    target: 'Action',
    concept: 'action',
    evidence: [
      'packages/pkg-db/docs/schema-actions-map.md:3-8',
      'packages/pkg-db/docs/schema-actions-map.md:12',
    ],
    notes: ['bigint-id', 'inheritance-facet'],
    idColumn: 'id',
  },
];

export const CAVEATS: ReadonlyArray<Caveat> = [
  {
    tag: 'bigint-id',
    statement: 'Target record IDs are generated BigInt; legacy Odoo integer IDs are not copied.',
    evidence: ['docs/DIFF.md:448', 'packages/pkg-db/docs/schema-foundation-map.md:9'],
  },
  {
    tag: 'intentional-naming',
    statement: 'Renamed columns and semantic join columns are approved differences, not parity.',
    evidence: ['docs/DIFF.md:430', 'packages/pkg-db/docs/schema-utm-map.md:58-68'],
  },
  {
    tag: 'inheritance-facet',
    statement:
      'Odoo inherited tables become one canonical identity with facets, not the same tables.',
    evidence: [
      'packages/pkg-db/docs/schema-actions-map.md:3-8',
      'packages/pkg-db/docs/schema-product-map.md:18-22',
    ],
  },
  {
    tag: 'partial-addon-profile',
    statement: 'Each reference profile is a partial addon set; absence is not evidence of removal.',
    evidence: [
      'packages/pkg-db/docs/odoo-reference-core.md:3',
      'packages/pkg-db/docs/community-schema-scope.md:1-4',
      'packages/pkg-db/docs/schema-utm-map.md:19-22',
    ],
  },
  {
    tag: 'schema-scope',
    statement:
      'Mappings apply only to the documented public schema; same-named relations elsewhere stay unknown.',
    evidence: ['packages/pkg-db/docs/odoo-reference-core.md:46'],
  },
  {
    tag: 'behavior-not-established',
    statement: 'Stored values and similar catalog shape never establish import or behavior parity.',
    evidence: ['packages/pkg-db/docs/README.md:3-5', 'docs/DIFF.md:17'],
  },
];

export function bySource(
  mappings: ReadonlyArray<ConceptMapping> = CONCEPT_MAPPINGS,
): Map<string, ConceptMapping> {
  return new Map(
    mappings.map((mapping) => [relationName(mapping.schema, mapping.source), mapping]),
  );
}
