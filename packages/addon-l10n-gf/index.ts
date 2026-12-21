// Public entry point: pure ports of Odoo 20 l10n_gf (Guyana - Accounting).
// l10n_gf itself is a metadata addon (manifest and translations); the gf chart
// template it activates is defined by its l10n_fr_account dependency.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/l10n-gf.md maps every item to ported, gap or out of scope.

export { GF_COUNTRY_CODE, L10N_GF_MANIFEST, L10N_GF_MODULE } from './lib/manifest';
export type { L10nGfManifest } from './lib/manifest';
export {
  GF_ACCOUNT_TAG_TEMPLATE_CODE,
  GF_CHART_TEMPLATE_CODE,
  GF_CHART_TEMPLATE_DATA,
  gfAccountTagTemplateCode,
  gfChartTemplateData,
} from './lib/template';
export type { GfChartTemplateData } from './lib/template';
