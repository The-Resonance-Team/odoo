// Public entry point: pure ports of Odoo 20 crm_sale_project behavior (the
// crm.lead project/task counters and project-creation context, the
// project.project lead defaults and actions, the sale.order project link and
// the project template wizard customer action). Implementation lives in lib/
// and is private (packages/README.md). The ORM writes, the views, data, mail
// and UTM wiring are not ported; docs/diff/crm-sale-project.md maps every
// method to ported, gap or out of scope.

export type { LeadProject, LeadTask } from './lib/project-counts';
export { computeLeadTaskCounts, computeProjectCounts } from './lib/project-counts';

export type {
  CreateProjectActionInput,
  LeadSaleLine,
  ProjectCreateContext,
  ProjectCreateContextInput,
} from './lib/project-create-context';
export {
  computeCreateProjectAction,
  computeProjectCreateContext,
  CREATE_PROJECT_ACTION_NAME,
  PROJECT_SALE_METHODS,
  selectProjectCreateSaleLine,
} from './lib/project-create-context';

export type {
  OpportunityProjectContext,
  ProjectActionDomain,
  ProjectActionDomainLeaf,
  ProjectViewAction,
  ProjectViewActionInput,
} from './lib/crm-lead-actions';
export {
  computeOpportunityQuotationProjectContext,
  computeProjectViewAction,
} from './lib/crm-lead-actions';

export type { LeadAction } from './lib/project-project';
export {
  computeLeadAction,
  computeProjectDefaults,
  extendTemplateDefaultContextWhitelist,
} from './lib/project-project';

export type {
  ReinvoiceProject,
  SaleOrderProjectLink,
  SaleOrderProjectLinkInput,
} from './lib/sale-order';
export { planSaleOrderProjectLink } from './lib/sale-order';

export type {
  CustomerAction,
  CustomerActionInput,
  CustomerActionPlan,
  ProjectCreationInput,
  ProjectCreationPlan,
  TemplateViewContextInput,
} from './lib/project-template-wizard';
export {
  CUSTOMER_ACTIONS,
  DEFAULT_CUSTOMER_ACTION,
  isCustomerActionVisible,
  mergeTemplateViewContext,
  planCustomerAction,
  planProjectCreation,
} from './lib/project-template-wizard';
