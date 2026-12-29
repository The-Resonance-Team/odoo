// Public entry point: pure ports of Odoo 20 populate behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM execution (jobs/sessions/create/write/function), DB locks/profiling,
// multiprocessing workers, the CLI, and Odoo template-inheritance/XPath are
// not ported; docs/diff/populate.md maps every behavior to ported/gap/out of scope.

export { deriveSeedFrom, MASK_INT32 } from './lib/seed';

export type { SubjobPlan, SeenEntry } from './lib/planning';
export {
  DEFAULT_GENERATORS,
  DEFAULT_WEIGHT,
  MAX_RETRY,
  MAX_RECORD_COMMIT_SIZE,
  POPULATE_SESSION_LOCK_NAMESPACE,
  formatDuration,
  isExecutableJob,
  isMultiprocessingEnabledEnv,
  jobProgress,
  planSubjobBatches,
  roundRobinSubset,
  scaleBlockCount,
  seenEntry,
  seenEntryKey,
  sessionProgress,
} from './lib/planning';

export type { Distribution, DistributionFactory, RandomSource } from './lib/distributions';
export { MAX_REJECTION_SAMPLES, WeightedDistribution, clamp } from './lib/distributions';

export type { BlueprintBlock, XmlNode } from './lib/blueprint-xml';
export { ensureRoot, parseXmlNodes } from './lib/blueprint-xml';

export {
  expandImports,
  namespaceReferences,
  parseBlueprintXml,
  parseXmlRoot,
} from './lib/blueprint-xml.parse';

export {
  BetaDistribution,
  ExponentialDistribution,
  NormalDistribution,
  PoissonDistribution,
  TriangularDistribution,
  UniformDistribution,
  createDistribution,
  distributionFromDefinition,
  parseDistributionDefinition,
} from './lib/distributions.more';

export type { DistributionName } from './lib/distributions.more';
