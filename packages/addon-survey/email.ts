// Public entry point: pure ports of the Odoo 20 email address helpers the
// survey invite uses. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/survey.md maps every helper.

export type { EmailTuple } from './lib/email';
export {
  emailNormalize,
  emailSplit,
  emailSplitAndFormat,
  formatAddress,
  normalizeEmailAddress,
  parseEmailTuples,
  splitEmailList,
} from './lib/email';
