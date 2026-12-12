// Public entry point: pure ports of Odoo 20 digest model behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, searches, writes, mail sending, QWeb rendering, views, assets,
// controllers, the wizard and access rules are not ported; docs/diff/digest.md
// maps every method to ported, gap or out of scope.

export type { CalendarDate } from '@odoo/addon-mail';

/** fields.Datetime.to_string, shared with _get_kpi_compute_parameters. */
export { formatOdooDateTime } from './lib/dates';

// digest.digest: selections, defaults, computes, onchange/actions and display.
export type {
  CurrencyDisplay,
  DigestFieldDescriptor,
  DigestState,
  DigestTimeframe,
  NaiveDateTimeRange,
  NextPeriodicity,
  Periodicity,
  PreferencesInput,
} from './lib/digest';
export {
  computeAvailableFields,
  computeIsSubscribed,
  computeMargin,
  computeNextRunDate,
  computePreferences,
  computeSlowdownLogLimit,
  computeTimeframes,
  DIGEST_DEFAULTS,
  DIGEST_PERIODICITIES,
  DIGEST_STATES,
  DIGEST_USER_DOMAIN,
  ensureNextRunDate,
  formatCurrencyAmount,
  getNextPeriodicity,
  KPI_FIELD_PREFIXES,
  resolveKpiCompanies,
  shouldSubscribe,
  shouldUnsubscribe,
} from './lib/digest';

// digest.digest KPI helpers (_compute_kpis and _calculate_kpi).
export type {
  DigestKpiSettings,
  KpiDomainInput,
  KpiField,
  KpiGroupRow,
  KpiMenuIds,
  KpiReadGroupInput,
  KpiReadGroupPlan,
} from './lib/kpis';
export {
  buildKpiDomain,
  buildKpiIconUrl,
  getAllKpiFields,
  getCompanyField,
  getKpiCustomSettings,
  ODOO_ICONS_CDN_URL,
  OVERRIDDEN_ICON_BY_MODULE,
  planKpiReadGroup,
  resolveKpiValue,
  sortKpiFields,
} from './lib/kpis';

// digest.tip: fields, defaults and the tip search domain.
export { buildTipSearchDomain, DIGEST_TIP_DEFAULTS, DIGEST_TIP_ORDER } from './lib/digest-tip';

// res.config.settings: the two digest config parameters.
export { DIGEST_CONFIG_PARAMETERS } from './lib/res-config-settings';

// res.users: the default-digest subscription on user creation.
export type { DefaultDigestSubscriptionInput, DigestUser } from './lib/res-users';
export { planDefaultDigestSubscription } from './lib/res-users';
