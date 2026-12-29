// Public entry point: pure ports of Odoo 20 project_mrp (the mrp-project
// bridge). Implementation lives in lib/ and is private (packages/README.md).
// Field storage, the ORM computes' wiring, action lookups, searches and every
// ORM/DML operation are not ported; docs/diff/project_mrp.md maps every method
// to ported, gap or out of scope.

export { getProjectDomain } from './lib/project-domain';

export type {
  BomGenerationAction,
  BomGenerationActionValues,
  OpenProjectActionValues,
  ProjectIdComputeInput,
  ProjectIdComputeResult,
} from './lib/mrp-production';
export {
  buildOpenProjectAction,
  computeBomGenerationAction,
  computeProjectId,
} from './lib/mrp-production';

export type {
  ProjectCountRow,
  ProjectRecordActionInput,
  ProjectRecordActionValues,
} from './lib/project-project';
export { buildBomAction, buildProductionAction, computeProjectCounts } from './lib/project-project';

export type { ProductionProjectRef } from './lib/stock';
export { computeMoProjectValues, computeProcurementProjectValues } from './lib/stock';
