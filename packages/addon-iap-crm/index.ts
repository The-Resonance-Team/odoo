// Public entry point: pure ports of the Odoo 20 iap_crm crm.lead
// extension. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, the merge workflow, storage and views are
// not ported; docs/diff/iap_crm.md maps every method to ported, gap or out of
// scope.

export type { RevealIdFieldMetadata } from './lib/reveal';
export { REVEAL_ID_FIELD, getMergeFields, mergeRevealId } from './lib/reveal';
