import type { PrismaService } from '@odoo/pkg-db';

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
