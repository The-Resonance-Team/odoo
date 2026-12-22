/**
 * Public entry point of the French e-invoicing (Approved Platform) port:
 * pure decisions and payload helpers extracted from Odoo 20 l10n_fr_pdp.
 * Implementation is private under lib/ (packages/README.md). The ORM models,
 * HTTP clients, XML writers, views, reports and wizards are not ported;
 * docs/diff/l10n-fr-pdp.md maps every method to ported, gap or out of scope.
 */

export * from './lib/territories';
export * from './lib/dates';
export * from './lib/identifiers';
export * from './lib/profile';
export * from './lib/status-codes';
export * from './lib/responses';
export * from './lib/response-state';
export * from './lib/flow';
export * from './lib/flow-send';
export * from './lib/flow-decisions';
export * from './lib/ubl-fr';
export * from './lib/ubl-parties';
export * from './lib/cii-fr';
export * from './lib/import-pipeline';
export * from './lib/tax-summary';
export * from './lib/xml-builder';
export * from './lib/invoice-nodes';
export * from './lib/validation';
export * from './lib/send';
export * from './lib/payments';
export * from './lib/company';
export * from './lib/partner';
