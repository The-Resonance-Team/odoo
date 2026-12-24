// Public entry point: pure ports of Odoo 20 privacy_lookup decisions
// (anonymization of names/emails for the privacy log, the wizard's
// query-model blacklist, and execution/records description formatting).
// The SQL lookup, ORM models, wizard actions and views are not ported.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/privacy_lookup.md maps every method to ported, gap or out of scope.

export type { PrivacyRecordLine } from './lib/privacy-lookup';
export {
  InvalidPrivacyEmailError,
  anonymizeEmail,
  anonymizeName,
  formatExecutionDetail,
  formatRecordsDescription,
  getQueryModelsBlacklist,
} from './lib/privacy-lookup';
