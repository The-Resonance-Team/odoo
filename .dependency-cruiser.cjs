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
 * Tier 1: addon-account-tax-python, addon-api-doc, addon-auth-passkey-portal, addon-auth-password-policy-portal, addon-auth-password-policy-signup, addon-auth-totp-portal, addon-barcodes, addon-barcodes-gs1-nomenclature, addon-base, addon-base-address-extended, addon-base-install-request, addon-base-report-paper-muncher, addon-base-report-wkhtmltox, addon-base-sparse-field, addon-cloud-storage-migration, addon-hr-gamification, addon-html-editor, addon-http-routing, addon-iap, addon-lunch, addon-mail-bot, addon-mail-tracking-mass-mailing, addon-mass-mailing, addon-mass-mailing-crm-sms, addon-mass-mailing-event-track, addon-mass-mailing-sale, addon-mass-mailing-themes, addon-microsoft-account, addon-mrp-landed-costs, addon-mrp-repair, addon-mrp-subcontracting, addon-mrp-subcontracting-account, addon-mrp-subcontracting-dropshipping, addon-mrp-subcontracting-landed-costs, addon-mrp-subcontracting-repair, addon-partner-autocomplete, addon-partnership, addon-payment-aps, addon-payment-asiapay, addon-payment-authorize, addon-payment-buckaroo, addon-payment-demo, addon-payment-dpo, addon-payment-flutterwave, addon-payment-iyzico, addon-payment-mercado-pago, addon-payment-mollie, addon-payment-nuvei, addon-payment-paymob, addon-payment-payu, addon-payment-qfpay, addon-payment-razorpay, addon-payment-redsys, addon-payment-toss-payments, addon-payment-worldline, addon-payment-xendit, addon-pos-discount, addon-pos-online-payment, addon-pos-restaurant, addon-pos-self-order, addon-pos-stock, addon-privacy-lookup, addon-product-margin, addon-product-matrix, addon-purchase-edi-ubl-bis3, addon-purchase-requisition-stock, addon-rating, addon-repair, addon-resource, addon-rpc, addon-sale-expense-margin, addon-sale-gelato, addon-sale-loyalty-delivery, addon-sale-pdf-quote-builder, addon-sales-team, addon-snailmail, addon-social-media, addon-stock-landed-costs, addon-uom, addon-website-blog, addon-website-cf-turnstile, addon-website-crm-partner-assign, addon-website-customer, addon-website-event-booth-sale, addon-website-event-track-live, addon-website-forum, addon-website-partner, addon-website-sale-mass-mailing, addon-website-sale-project.
 * Tier 2: addon-analytic, addon-hr, addon-hr-address-extended, addon-hr-skills, addon-hr-work-entry, addon-l10n-pl-edi-jst, addon-mail, addon-payment-adyen, addon-payment-paypal, addon-phone-validation, addon-pos-sale-stock, addon-product, addon-purchase-alternative, addon-purchase-product-matrix, addon-sale-margin, addon-sale-product-matrix, addon-sale-timesheet-margin, addon-slides, addon-stock-delivery, addon-utm.
 * Tier 3: addon-account, addon-auth-totp-mail, addon-calendar, addon-crm, addon-digest, addon-event, addon-fleet, addon-hr-attendance, addon-hr-holidays, addon-hr-recruitment, addon-hr-skills-survey, addon-iap-mail, addon-link-tracker, addon-mail-bot-hr, addon-mail-group, addon-mail-tracking, addon-maintenance, addon-marketing-card, addon-marketing-card-event, addon-mass-mailing-slides, addon-portal, addon-pos-hr, addon-resource-mail, addon-stock, addon-survey, addon-website-sale-slides.
 * Tier 4: addon-account-check-printing, addon-account-debit-note, addon-account-edi, addon-account-edi-ubl-cii, addon-account-fleet, addon-account-payment-custom, addon-account-payment-interco, addon-account-qr-code-emv, addon-account-qr-code-sepa, addon-account-update-tax-tags, addon-crm-iap-mine, addon-crm-mail-plugin, addon-hr-expense, addon-hr-fleet, addon-hr-holidays-attendance, addon-hr-maintenance, addon-hr-recruitment-skills, addon-hr-recruitment-survey, addon-hr-skills-event, addon-hr-skills-slides, addon-hr-timesheet, addon-hr-timesheet-attendance, addon-iap-crm, addon-l10n-es-edi-facturae, addon-l10n-fr-hr-holidays, addon-l10n-in-hr-holidays, addon-l10n-latam-check, addon-l10n-latam-invoice-document, addon-l10n-ph-invoice, addon-mass-mailing-crm, addon-mass-mailing-event, addon-pos-event, addon-pos-event-sale, addon-product-email-template, addon-product-expiry, addon-project, addon-purchase, addon-sale, addon-sale-management, addon-sms, addon-snailmail-account, addon-stock-account, addon-stock-fleet, addon-stock-maintenance, addon-survey-crm, addon-website-event-exhibitor, addon-website-event-track-quiz, addon-website-slides-forum.
 * Tier 5: addon-hr-presence, addon-hr-recruitment-sms, addon-l10n-account-edi-ubl-cii-tests, addon-l10n-ae-ubl-pint, addon-l10n-anz-ubl-pint, addon-l10n-cf, addon-l10n-fr-facturx-chorus-pro, addon-l10n-fr-pdp, addon-l10n-hk, addon-l10n-hr-edi, addon-l10n-in-stock, addon-l10n-jo-edi, addon-l10n-jp-ubl-pint, addon-l10n-kh, addon-l10n-mm, addon-l10n-my-ubl-pint, addon-l10n-ro-edi, addon-l10n-sa-edi, addon-l10n-sg, addon-l10n-sg-ubl-pint, addon-l10n-tw-edi-ecpay-sale, addon-mail-tracking-sms, addon-mass-mailing-event-sms, addon-mass-mailing-event-track-sms, addon-mass-mailing-sale-sms, addon-mass-mailing-sms, addon-mrp, addon-pos-self-order-sale, addon-project-account, addon-project-hr-expense, addon-project-hr-skills, addon-project-mail-plugin, addon-project-mrp, addon-project-mrp-account, addon-project-purchase, addon-project-purchase-stock, addon-project-sms, addon-project-stock, addon-project-stock-account, addon-project-timesheet-holidays, addon-project-todo, addon-purchase-alternative-stock, addon-purchase-requisition, addon-purchase-stock, addon-sale-crm, addon-sale-edi-ubl, addon-sale-expense, addon-sale-loyalty, addon-sale-project, addon-sale-project-stock-account, addon-sale-purchase, addon-sale-service, addon-sale-sms, addon-sale-stock, addon-sale-timesheet, addon-sms-twilio, addon-stock-dropshipping, addon-stock-sms, addon-website-crm-sms, addon-website-mass-mailing-sms.
 * Tier 6: addon-gamification-sale-crm, addon-l10n-gr-edi-delivery-note, addon-l10n-in-purchase-stock, addon-l10n-in-sale-stock, addon-l10n-it-stock-ddt, addon-l10n-jo-edi-pos, addon-mrp-account, addon-mrp-delivery, addon-mrp-product-expiry, addon-mrp-subcontracting-purchase, addon-pos-mrp, addon-project-mrp-stock-landed-costs, addon-project-stock-landed-costs, addon-purchase-mrp, addon-sale-mrp, addon-sale-mrp-margin, addon-sale-project-stock, addon-sale-purchase-project, addon-sale-purchase-stock, addon-sale-stock-margin.
 * @type {readonly (readonly string[])[]}
 */
const ADDON_TIERS = [
  [
    'addon-account-tax-python',
    'addon-api-doc',
    'addon-auth-passkey-portal',
    'addon-auth-password-policy-portal',
    'addon-auth-password-policy-signup',
    'addon-auth-totp-portal',
    'addon-barcodes',
    'addon-barcodes-gs1-nomenclature',
    'addon-base',
    'addon-base-address-extended',
    'addon-base-install-request',
    'addon-base-report-paper-muncher',
    'addon-base-report-wkhtmltox',
    'addon-base-sparse-field',
    'addon-cloud-storage-migration',
    'addon-hr-gamification',
    'addon-html-editor',
    'addon-http-routing',
    'addon-iap',
    'addon-lunch',
    'addon-mail-bot',
    'addon-mail-tracking-mass-mailing',
    'addon-mass-mailing',
    'addon-mass-mailing-crm-sms',
    'addon-mass-mailing-event-track',
    'addon-mass-mailing-sale',
    'addon-mass-mailing-themes',
    'addon-microsoft-account',
    'addon-mrp-landed-costs',
    'addon-mrp-repair',
    'addon-mrp-subcontracting',
    'addon-mrp-subcontracting-account',
    'addon-mrp-subcontracting-dropshipping',
    'addon-mrp-subcontracting-landed-costs',
    'addon-mrp-subcontracting-repair',
    'addon-partner-autocomplete',
    'addon-partnership',
    'addon-payment-aps',
    'addon-payment-asiapay',
    'addon-payment-authorize',
    'addon-payment-buckaroo',
    'addon-payment-demo',
    'addon-payment-dpo',
    'addon-payment-flutterwave',
    'addon-payment-iyzico',
    'addon-payment-mercado-pago',
    'addon-payment-mollie',
    'addon-payment-nuvei',
    'addon-payment-paymob',
    'addon-payment-payu',
    'addon-payment-qfpay',
    'addon-payment-razorpay',
    'addon-payment-redsys',
    'addon-payment-toss-payments',
    'addon-payment-worldline',
    'addon-payment-xendit',
    'addon-pos-discount',
    'addon-pos-online-payment',
    'addon-pos-restaurant',
    'addon-pos-self-order',
    'addon-pos-stock',
    'addon-privacy-lookup',
    'addon-product-margin',
    'addon-product-matrix',
    'addon-purchase-edi-ubl-bis3',
    'addon-purchase-requisition-stock',
    'addon-rating',
    'addon-repair',
    'addon-resource',
    'addon-rpc',
    'addon-sale-expense-margin',
    'addon-sale-gelato',
    'addon-sale-loyalty-delivery',
    'addon-sale-pdf-quote-builder',
    'addon-sales-team',
    'addon-snailmail',
    'addon-social-media',
    'addon-stock-landed-costs',
    'addon-uom',
    'addon-website-blog',
    'addon-website-cf-turnstile',
    'addon-website-crm-partner-assign',
    'addon-website-customer',
    'addon-website-event-booth-sale',
    'addon-website-event-track-live',
    'addon-website-forum',
    'addon-website-partner',
    'addon-website-partnership',
    'addon-website-sale-mass-mailing',
    'addon-website-sale-project',
  ],
  [
    'addon-analytic',
    'addon-hr',
    'addon-hr-address-extended',
    'addon-hr-skills',
    'addon-hr-work-entry',
    'addon-l10n-pl-edi-jst',
    'addon-mail',
    'addon-payment-adyen',
    'addon-payment-paypal',
    'addon-phone-validation',
    'addon-pos-sale-stock',
    'addon-product',
    'addon-purchase-alternative',
    'addon-purchase-product-matrix',
    'addon-sale-margin',
    'addon-sale-product-matrix',
    'addon-sale-timesheet-margin',
    'addon-slides',
    'addon-stock-delivery',
    'addon-utm',
  ],
  [
    'addon-account',
    'addon-auth-totp-mail',
    'addon-calendar',
    'addon-crm',
    'addon-digest',
    'addon-event',
    'addon-fleet',
    'addon-hr-attendance',
    'addon-hr-holidays',
    'addon-hr-recruitment',
    'addon-hr-skills-survey',
    'addon-iap-mail',
    'addon-link-tracker',
    'addon-mail-bot-hr',
    'addon-mail-group',
    'addon-mail-tracking',
    'addon-maintenance',
    'addon-marketing-card',
    'addon-marketing-card-event',
    'addon-mass-mailing-slides',
    'addon-portal',
    'addon-pos-hr',
    'addon-resource-mail',
    'addon-stock',
    'addon-survey',
    'addon-website-sale-slides',
  ],
  [
    'addon-account-check-printing',
    'addon-account-debit-note',
    'addon-account-edi',
    'addon-account-edi-ubl-cii',
    'addon-account-fleet',
    'addon-account-payment-custom',
    'addon-account-payment-interco',
    'addon-account-qr-code-emv',
    'addon-account-qr-code-sepa',
    'addon-account-update-tax-tags',
    'addon-crm-iap-mine',
    'addon-crm-mail-plugin',
    'addon-hr-expense',
    'addon-hr-fleet',
    'addon-hr-holidays-attendance',
    'addon-hr-maintenance',
    'addon-hr-recruitment-skills',
    'addon-hr-recruitment-survey',
    'addon-hr-skills-event',
    'addon-hr-skills-slides',
    'addon-hr-timesheet',
    'addon-hr-timesheet-attendance',
    'addon-iap-crm',
    'addon-l10n-es-edi-facturae',
    'addon-l10n-fr-hr-holidays',
    'addon-l10n-in-hr-holidays',
    'addon-l10n-latam-check',
    'addon-l10n-latam-invoice-document',
    'addon-l10n-ph-invoice',
    'addon-mass-mailing-crm',
    'addon-mass-mailing-event',
    'addon-pos-event',
    'addon-pos-self-order-event',
    'addon-pos-event-sale',
    'addon-product-email-template',
    'addon-product-expiry',
    'addon-project',
    'addon-purchase',
    'addon-sale',
    'addon-sale-management',
    'addon-sms',
    'addon-snailmail-account',
    'addon-stock-account',
    'addon-stock-fleet',
    'addon-stock-maintenance',
    'addon-survey-crm',
    'addon-website-event-exhibitor',
    'addon-website-event-track-quiz',
    'addon-website-slides-forum',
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
    'addon-mail-tracking-sms',
    'addon-mass-mailing-event-sms',
    'addon-mass-mailing-event-track-sms',
    'addon-mass-mailing-sale-sms',
    'addon-mass-mailing-sms',
    'addon-mrp',
    'addon-pos-self-order-sale',
    'addon-project-account',
    'addon-project-hr-expense',
    'addon-project-hr-skills',
    'addon-project-mail-plugin',
    'addon-project-mrp',
    'addon-project-mrp-account',
    'addon-project-purchase',
    'addon-project-purchase-stock',
    'addon-project-sale-expense',
    'addon-project-sms',
    'addon-project-stock',
    'addon-project-stock-account',
    'addon-project-timesheet-holidays',
    'addon-project-todo',
    'addon-purchase-alternative-stock',
    'addon-purchase-requisition',
    'addon-purchase-stock',
    'addon-sale-crm',
    'addon-sale-edi-ubl',
    'addon-sale-expense',
    'addon-sale-loyalty',
    'addon-sale-project',
    'addon-sale-project-stock-account',
    'addon-sale-purchase',
    'addon-sale-service',
    'addon-sale-sms',
    'addon-sale-stock',
    'addon-sale-timesheet',
    'addon-sms-twilio',
    'addon-stock-dropshipping',
    'addon-stock-sms',
    'addon-website-crm-sms',
    'addon-website-mass-mailing-sms',
  ],
  [
    'addon-gamification-sale-crm',
    'addon-l10n-gr-edi-delivery-note',
    'addon-l10n-in-purchase-stock',
    'addon-l10n-in-sale-stock',
    'addon-l10n-it-stock-ddt',
    'addon-l10n-jo-edi-pos',
    'addon-mrp-account',
    'addon-purchase-alternative-sale',
    'addon-sale-project-margin',
    'addon-sale-gelato-stock',
    'addon-pos-sale-margin',
    'addon-pos-repair',
    'addon-pos-sale-loyalty',
    'addon-pos-sale-delivery',
    'addon-pos-restaurant-loyalty',
    'addon-pos-sms',
    'addon-pos-hr-restaurant',
    'addon-pos-account-tax-python',
    'addon-pos-self-order-sms',
    'addon-pos-edi-ubl',
    'addon-pos-partner-autocomplete',
    'addon-pos-online-payment-self-order',
    'addon-pos-adyen',
    'addon-pos-stripe',
    'addon-pos-mollie',
    'addon-pos-razorpay',
    'addon-pos-viva-com',
    'addon-pos-worldline',
    'addon-pos-sumup',
    'addon-pos-qfpay',
    'addon-pos-pine-labs',
    'addon-pos-cashdro',
    'addon-pos-cashmatic',
    'addon-pos-safaricom',
    'addon-pos-dpopay',
    'addon-pos-imin',
    'addon-pos-mercado-pago',
    'addon-pos-glory-cash',
    'addon-pos-self-order-qfpay',
    'addon-pos-bancontact-pay',
    'addon-pos-self-order-pine-labs',
    'addon-pos-self-order-razorpay',
    'addon-pos-self-order-bancontact-pay',
    'addon-portal-discuss',
    'addon-portal-rating',
    'addon-microsoft-outlook',
    'addon-microsoft-calendar',
    'addon-iot-drivers',
    'addon-im-livechat',
    'addon-hr-livechat',
    'addon-website-livechat',
    'addon-crm-livechat',
    'addon-website-crm-livechat',
    'addon-website-mail-group',
    'addon-iot-webserial',
    'addon-printer',
    'addon-populate',
    'addon-account-test',
    'addon-payment-custom',
    'addon-payment-ecpay',
    'addon-purchase-repair',
    'addon-sale-stock-product-expiry',
    'addon-mrp-delivery',
    'addon-mrp-product-expiry',
    'addon-mrp-subcontracting-purchase',
    'addon-pos-mrp',
    'addon-project-mrp-stock-landed-costs',
    'addon-project-mrp-sale',
    'addon-project-stock-landed-costs',
    'addon-purchase-mrp',
    'addon-sale-mrp',
    'addon-sale-mrp-margin',
    'addon-sale-project-stock',
    'addon-sale-purchase-project',
    'addon-sale-purchase-stock',
    'addon-sale-stock-margin',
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
