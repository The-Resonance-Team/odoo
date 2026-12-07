// Public entry point: pure analytic distribution and plan rules.
// Implementation is private (packages/README.md).
export type {
  AnalyticAccountRef,
  AnalyticDistribution,
  AnalyticDistributionErrorCode,
  NormalizeDistributionOptions,
} from './lib/distribution';
export {
  AnalyticDistributionError,
  normalizeDistribution,
  parseDistributionAccountIds,
} from './lib/distribution';
export { accountColumnName, planColumnName } from './lib/plan';
