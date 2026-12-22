// Public entry point: pure ports of Odoo 20 l10n_es_stock (Spain - Stock -
// DeCA). The DeCA document is generated from outgoing deliveries, so the
// package exposes the picking print validation and wizard action, the
// attachment count and window action, the wizard's attachment/URL/report
// mapping and the report's destination grouping. Implementation lives in lib/
// and is private (packages/README.md). Views, templates, data loading, the
// attachment and PDF writes, and the inherited CMR goods computation are not
// ported; docs/diff/l10n-es-stock.md maps every method to ported, gap or out
// of scope.

export type { DecaPicking, DecaPrintPlan, DecaWizardAction } from './lib/stock-picking';
export { planDecaPrint } from './lib/stock-picking';

export type {
  DecaPickingAttachment,
  DecaPickingCount,
  DecaPickingDomain,
  DecaPickingsWindowAction,
  DecaPickingsWindowInput,
} from './lib/ir-attachment';
export {
  computeDecaPickingCounts,
  decaPickingSearchDomain,
  planOpenDecaPickings,
} from './lib/ir-attachment';

export type {
  DecaAttachmentValues,
  DecaDownloadAction,
  DecaGenerationInput,
  DecaGenerationPlan,
  DecaReportData,
  DecaWizardValues,
} from './lib/deca-wizard';
export {
  buildDecaAttachmentName,
  buildDecaContentUrl,
  buildDecaDownloadAction,
  buildDecaReportData,
  planDecaGeneration,
} from './lib/deca-wizard';

export type { DecaDestinationGroup, DecaReportPicking, DecaReportPlan } from './lib/report';
export { pickingConsigneeId, planDecaReport } from './lib/report';
