// @ts-check
// Deep-module enforcement for dependency-cruiser.
//
// Each package under the packages root is a DEEP MODULE: a lot of behaviour
// behind a small interface. A package's PUBLIC SURFACE is its ENTRY POINTS:
// the files at the package root. Implementation lives in SUBFOLDERS and is
// private (by convention `lib/` for implementation and `tests/` for tests,
// though any subfolder is private). A package may expose several small entry
// points (index.ts, client.ts, server.ts, …); prefer that over one giant
// barrel index.

/** Where packages live. One immediate child dir per package (flat, no nesting). */
const PACKAGES_ROOT = 'packages';

/**
 * Addon tier order, lowest tier first. An addon may import addons below it,
 * never above it. Declared when real addons land (packages/README.md).
 * Tier 1: addon-account-tax-python, addon-barcodes, addon-base, addon-base-address-extended, addon-iap, addon-mail-bot, addon-product-margin, addon-product-matrix, addon-resource, addon-sale-gelato, addon-sale-pdf-quote-builder, addon-uom.
 * Tier 2: addon-analytic, addon-hr, addon-hr-address-extended, addon-hr-skills, addon-hr-work-entry, addon-l10n-pl-edi-jst, addon-mail, addon-phone-validation, addon-product, addon-sale-margin, addon-sale-product-matrix, addon-slides, addon-utm.
 * Tier 3: addon-account, addon-calendar, addon-crm, addon-digest, addon-event, addon-fleet, addon-hr-attendance, addon-hr-holidays, addon-hr-recruitment, addon-iap-mail, addon-link-tracker, addon-mail-group, addon-maintenance, addon-portal, addon-stock, addon-survey.
 * Tier 4: addon-account-check-printing, addon-account-debit-note, addon-account-edi, addon-account-edi-ubl-cii, addon-account-fleet, addon-account-qr-code-emv, addon-account-qr-code-sepa, addon-account-update-tax-tags, addon-hr-expense, addon-hr-fleet, addon-hr-holidays-attendance, addon-hr-maintenance, addon-hr-recruitment-skills, addon-hr-skills-slides, addon-hr-timesheet, addon-hr-timesheet-attendance, addon-l10n-es-edi-facturae, addon-l10n-fr-hr-holidays, addon-l10n-in-hr-holidays, addon-l10n-latam-check, addon-l10n-latam-invoice-document, addon-l10n-ph-invoice, addon-product-email-template, addon-product-expiry, addon-project, addon-purchase, addon-sale, addon-sale-management, addon-sms, addon-stock-account, addon-stock-fleet, addon-stock-maintenance.
 * Tier 5: addon-hr-presence, addon-hr-recruitment-sms, addon-l10n-account-edi-ubl-cii-tests, addon-l10n-ae-ubl-pint, addon-l10n-anz-ubl-pint, addon-l10n-cf, addon-l10n-fr-facturx-chorus-pro, addon-l10n-fr-pdp, addon-l10n-hk, addon-l10n-hr-edi, addon-l10n-in-stock, addon-l10n-jo-edi, addon-l10n-jp-ubl-pint, addon-l10n-kh, addon-l10n-mm, addon-l10n-my-ubl-pint, addon-l10n-ro-edi, addon-l10n-sa-edi, addon-l10n-sg, addon-l10n-sg-ubl-pint, addon-l10n-tw-edi-ecpay-sale, addon-mrp, addon-project-account, addon-project-sms, addon-project-stock, addon-project-timesheet-holidays, addon-project-todo, addon-purchase-stock, addon-sale-crm, addon-sale-edi-ubl, addon-sale-expense, addon-sale-loyalty, addon-sale-project, addon-sale-purchase, addon-sale-service, addon-sale-sms, addon-sale-stock, addon-sale-timesheet, addon-stock-sms.
 * Tier 6: addon-l10n-gr-edi-delivery-note, addon-l10n-in-purchase-stock, addon-l10n-in-sale-stock, addon-l10n-it-stock-ddt, addon-l10n-jo-edi-pos, addon-mrp-account, addon-mrp-product-expiry, addon-sale-mrp.
 * @type {readonly (readonly string[])[]}
 */
const ADDON_TIERS = [
  [
    'addon-account-tax-python',
    'addon-barcodes',
    'addon-base',
    'addon-base-address-extended',
    'addon-iap',
    'addon-mail-bot',
    'addon-product-margin',
    'addon-product-matrix',
    'addon-resource',
    'addon-sale-gelato',
    'addon-sale-pdf-quote-builder',
    'addon-uom',
  ],
  [
    'addon-analytic',
    'addon-hr',
    'addon-hr-address-extended',
    'addon-hr-skills',
    'addon-hr-work-entry',
    'addon-l10n-pl-edi-jst',
    'addon-mail',
    'addon-phone-validation',
    'addon-product',
    'addon-sale-margin',
    'addon-sale-product-matrix',
    'addon-slides',
    'addon-utm',
  ],
  [
    'addon-account',
    'addon-calendar',
    'addon-crm',
    'addon-digest',
    'addon-event',
    'addon-fleet',
    'addon-hr-attendance',
    'addon-hr-holidays',
    'addon-hr-recruitment',
    'addon-iap-mail',
    'addon-link-tracker',
    'addon-mail-group',
    'addon-maintenance',
    'addon-portal',
    'addon-stock',
    'addon-survey',
  ],
  [
    'addon-account-check-printing',
    'addon-account-debit-note',
    'addon-account-edi',
    'addon-account-edi-ubl-cii',
    'addon-account-fleet',
    'addon-account-qr-code-emv',
    'addon-account-qr-code-sepa',
    'addon-account-update-tax-tags',
    'addon-hr-expense',
    'addon-hr-fleet',
    'addon-hr-holidays-attendance',
    'addon-hr-maintenance',
    'addon-hr-recruitment-skills',
    'addon-hr-skills-slides',
    'addon-hr-timesheet',
    'addon-hr-timesheet-attendance',
    'addon-l10n-es-edi-facturae',
    'addon-l10n-fr-hr-holidays',
    'addon-l10n-in-hr-holidays',
    'addon-l10n-latam-check',
    'addon-l10n-latam-invoice-document',
    'addon-l10n-ph-invoice',
    'addon-product-email-template',
    'addon-product-expiry',
    'addon-project',
    'addon-purchase',
    'addon-sale',
    'addon-sale-management',
    'addon-sms',
    'addon-stock-account',
    'addon-stock-fleet',
    'addon-stock-maintenance',
  ],
  [
    'addon-hr-presence',
    'addon-hr-recruitment-sms',
    'addon-l10n-account-edi-ubl-cii-tests',
    'addon-l10n-ae-ubl-pint',
    'addon-l10n-anz-ubl-pint',
    'addon-l10n-cf',
    'addon-l10n-fr-facturx-chorus-pro',
    'addon-l10n-fr-pdp',
    'addon-l10n-hk',
    'addon-l10n-hr-edi',
    'addon-l10n-in-stock',
    'addon-l10n-jo-edi',
    'addon-l10n-jp-ubl-pint',
    'addon-l10n-kh',
    'addon-l10n-mm',
    'addon-l10n-my-ubl-pint',
    'addon-l10n-ro-edi',
    'addon-l10n-sa-edi',
    'addon-l10n-sg',
    'addon-l10n-sg-ubl-pint',
    'addon-l10n-tw-edi-ecpay-sale',
    'addon-mrp',
    'addon-project-account',
    'addon-project-sms',
    'addon-project-stock',
    'addon-project-timesheet-holidays',
    'addon-project-todo',
    'addon-purchase-stock',
    'addon-sale-crm',
    'addon-sale-edi-ubl',
    'addon-sale-expense',
    'addon-sale-loyalty',
    'addon-sale-project',
    'addon-sale-purchase',
    'addon-sale-service',
    'addon-sale-sms',
    'addon-sale-stock',
    'addon-sale-timesheet',
    'addon-stock-sms',
  ],
  [
    'addon-l10n-gr-edi-delivery-note',
    'addon-l10n-in-purchase-stock',
    'addon-l10n-in-sale-stock',
    'addon-l10n-it-stock-ddt',
    'addon-l10n-jo-edi-pos',
    'addon-mrp-account',
    'addon-mrp-product-expiry',
    'addon-sale-mrp',
  ],
];

// --- derived patterns (no need to edit) -------------------------------------
const R = PACKAGES_ROOT;
/**
 * A package's private internals: anything nested inside a package subfolder.
 * The package's root files are its entry points and are NOT matched here:
 * they stay importable from outside.
 */
const PACKAGE_INTERNALS = `^${R}/[^/]+/[^/]+/`;

/**
 * One forbidden rule per (lower, higher) addon pair: a lower-tier addon never
 * imports a higher-tier one.
 * @param {readonly (readonly string[])[]} tiers lowest tier first
 * @returns {import('dependency-cruiser').IForbiddenRuleType[]}
 */
function addonTierRules(tiers) {
  /** @type {import('dependency-cruiser').IForbiddenRuleType[]} */
  const rules = [];
  for (let index = 0; index < tiers.length - 1; index += 1) {
    for (const lower of tiers[index]) {
      for (const higher of tiers.slice(index + 1).flat()) {
        rules.push({
          name: `addon-tier-order-${lower}-below-${higher}`,
          comment: `Addon tier order: ${lower} sits below ${higher} and never imports it.`,
          severity: 'error',
          from: { path: `^${R}/${lower}/` },
          to: { path: `^${R}/${higher}/` },
        });
      }
    }
  }
  return rules;
}

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'entrypoint-boundary-from-app',
      comment:
        "App/root code may import a package's entry points (its root files), but nothing inside its subfolders.",
      severity: 'error',
      from: { pathNot: `^${R}/` }, // importer is NOT inside any package
      to: { path: PACKAGE_INTERNALS },
    },
    {
      name: 'entrypoint-boundary-across-packages',
      comment:
        "A package's own files import each other freely, but may reach OTHER packages only through their entry points, never their internals.",
      severity: 'error',
      // importer is inside a package ($1), but is not a test file
      from: { path: `^${R}/([^/]+)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/`, // same package → intra-package freedom
      },
    },
    {
      name: 'tests-through-entrypoints',
      comment:
        "A package's tests exercise it through its entry points like everyone else: they may import any package's entry points and their own tests/ fixtures, but never any package's internals, not even their own.",
      severity: 'error',
      from: { path: `^${R}/([^/]+)/tests/` }, // a test file, in package $1
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/tests/`, // own tests/ fixtures → allowed
      },
    },
    {
      name: 'tests-folder-is-private',
      comment:
        "A package's tests/ folder is reachable only from tests: nothing else may import fixtures.",
      severity: 'error',
      from: { pathNot: `^${R}/[^/]+/tests/` }, // importer is not itself a test
      to: { path: `^${R}/[^/]+/tests/` },
    },
    {
      name: 'no-circular',
      comment: 'No dependency cycles, including between packages.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },

    // Addon-to-addon tier order, one forbidden rule per (lower, higher) pair.
    ...addonTierRules(ADDON_TIERS),

    // --- Layering: which packages may depend on which -------------------------
    // Interface-hiding controls HOW you import (through the entry points).
    // Layering controls WHICH packages may depend on which. Role prefixes are
    // the tiers: pkg-* (shared/db/contracts), addon-*, app-*.
    // Addon-to-addon tier order is declared when real addons land; until then
    // `no-circular` plus these two one-way rules hold the graph.
    {
      name: 'shared-may-not-depend-on-consumers',
      comment: 'pkg-* modules are the lowest tier: no addon or app imports.',
      severity: 'error',
      from: { path: `^${R}/pkg-` },
      to: { path: `^${R}/(addon|app)-` },
    },
    {
      name: 'addons-may-not-depend-on-apps',
      comment: 'addon-* modules are libraries; they never import an app.',
      severity: 'error',
      from: { path: `^${R}/addon-` },
      to: { path: `^${R}/app-` },
    },
  ],
  options: {
    parser: 'swc',
    exclude: { path: '^packages/[^/]+/src/generated/' },
    doNotFollow: { path: 'node_modules' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
