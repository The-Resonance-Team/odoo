// Public entry point: pure port of survey.user_input._prepare_statistics.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/survey.md maps every method.

export type {
  SectionCounts,
  StatisticLine,
  StatisticQuestion,
  StatisticSuggestedAnswer,
  StatisticsInput,
  StatisticsResult,
  StatisticsTotal,
} from './lib/statistics';
export { prepareStatistics } from './lib/statistics';
