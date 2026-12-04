/** Catalog comparison entrypoint. */

export { compareSchemas } from '../comparison/compare';
export type { ComparisonInput, ComparisonReport, ConceptComparison } from '../comparison/compare';
export { CATALOG_QUERY_SET, createCatalogSessionFactory, readCatalog } from '../comparison/catalog';
export {
  ComparisonConfigError,
  describeTarget,
  parseTargets,
  redactSecrets,
  targetsFromEnv,
} from '../comparison/config';
export type { ParsedTarget, TargetPair } from '../comparison/config';
