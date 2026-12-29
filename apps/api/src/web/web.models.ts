import type { PrismaService } from '@odoo/pkg-db';

import { accountMoveLineModel } from './web.models.account-move-line';
import { accountAccountModel } from './web.models.account';
import { productTemplateModel } from './web.models.product-template';
import { employeeModel } from './web.models.employee';
import { crmLeadModel } from './web.models.crm-lead';
import { projectModel, taskModel } from './web.models.project';
import { pickingModel } from './web.models.picking';
import { purchaseOrderLineModel } from './web.models.purchase-order-line';
import { stockMoveLineModel } from './web.models.stock-move-line';
import { purchaseOrderModel } from './web.models.purchase';
import { saleOrderLineModel } from './web.models.sale-order-line';
import { saleOrderModel } from './web.models.sale-order';
import { accountMoveModel } from './web.models.account-move';
import { accountJournalModel } from './web.models.account-journal';
import { accountTaxModel } from './web.models.account-tax';
import { mailTemplateModel } from './web.models.mail-template';
import { pricelistModel } from './web.models.pricelist';
import { resourceCalendarModel } from './web.models.resource-calendar';
import { departmentModel } from './web.models.hr.department';
import { jobModel } from './web.models.hr.job';
import { analyticAccountModel } from './web.models.analytic-account';
import { mailAliasModel } from './web.models.mail-alias';
import { partnerIndustryModel } from './web.models.partner-industry';
import { categoryModel } from './web.models.category';
import { productModel } from './web.models.product';
import { clearingLabelModel } from './web.models.clearing-label';
import { partnerBankModel } from './web.models.bank';
import { moduleModel } from './web.models.module';
import { uomModel } from './web.models.uom';
import { actionModels } from './web.models.action';
import { attachmentModel } from './web.models.attachment';
import { companyModel } from './web.models.company';
import { httpModel } from './web.models.http';
import { currencyModel, languageModel } from './web.models.locale';
import { menuModel } from './web.models.menu';
import { modelModel } from './web.models.model';
import { partnerModel } from './web.models.partner';
import { groupModel, userModel } from './web.models.user';
import { viewModel } from './web.models.view';

import type { FieldMap } from './web.fields';
import type { OrmRecord } from './web.types';
import type { ModelWrites } from './web.writes';

/**
 * One Odoo model the rewrite serves from its Prisma tables: the Odoo field
 * metadata the client reads (fields_get, projection) and the loader that maps
 * the Prisma rows to Odoo record values.
 */
export interface ModelDescriptor {
  readonly model: string;
  /** Odoo's _order default for the model. */
  readonly order: string;
  readonly fields: FieldMap;
  readonly load: (
    prisma: PrismaService,
    ids?: readonly bigint[],
  ) => Promise<Map<bigint, OrmRecord>>;
  /** The model's write surface; absent means the model is read-only. */
  readonly writes?: ModelWrites;
}

/** The model allow-list: an Odoo model name is served only when it is here. */
const DESCRIPTORS: readonly ModelDescriptor[] = [
  menuModel,
  ...actionModels,
  viewModel,
  groupModel,
  companyModel,
  userModel,
  currencyModel,
  languageModel,
  partnerModel,
  modelModel,
  attachmentModel,
  httpModel,
  accountMoveLineModel,
  accountAccountModel,
  productTemplateModel,
  employeeModel,
  crmLeadModel,
  projectModel,
  taskModel,
  pickingModel,
  stockMoveLineModel,
  purchaseOrderModel,
  purchaseOrderLineModel,
  saleOrderModel,
  saleOrderLineModel,
  accountMoveModel,
  accountJournalModel,
  accountTaxModel,
  mailTemplateModel,
  pricelistModel,
  resourceCalendarModel,
  departmentModel,
  jobModel,
  analyticAccountModel,
  mailAliasModel,
  partnerIndustryModel,
  categoryModel,
  productModel,
  clearingLabelModel,
  partnerBankModel,
  moduleModel,
  uomModel,
];

export const MODELS: Readonly<Record<string, ModelDescriptor>> = Object.fromEntries(
  DESCRIPTORS.map((descriptor) => [descriptor.model, descriptor]),
);

export function modelDescriptor(model: string): ModelDescriptor | undefined {
  return MODELS[model];
}

/** The allow-list as sorted names, for the unknown-model error message. */
export function exposedModelNames(): string[] {
  return Object.keys(MODELS).sort();
}
