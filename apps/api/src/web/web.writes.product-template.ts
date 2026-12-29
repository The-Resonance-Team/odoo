import { BadRequestException } from '@nestjs/common';

import type { ModelWrites, WriteClient } from './web.writes';

/** The external-identifier row Odoo's env.ref reads for the reference UoM. */
interface ExternalIdentifierRow {
  readonly recordId: bigint | null;
}

interface ExternalIdentifierDelegate {
  findUnique(args: {
    readonly where: { readonly module_name: { readonly module: string; readonly name: string } };
    readonly select: { readonly recordId: true };
  }): Promise<ExternalIdentifierRow | null>;
}

function externalIdentifierDelegate(tx: WriteClient): ExternalIdentifierDelegate {
  const delegate = tx.externalIdentifier;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate externalIdentifier is missing');
  }
  return delegate as ExternalIdentifierDelegate;
}

/**
 * Odoo 20: addons/product/models/product_template.py:29-43. uom_id is required
 * and _default_uom_id resolves self.env.ref('uom.product_uom_unit'); default_get
 * falls back on that default even when the context supplies an empty value.
 * The rewrite resolves the stored xmlid instead of inventing an id; when the
 * reference UoM is absent, create fails with a 400 and default_get returns
 * uom_id: false.
 */
export async function productTemplateDefaultValues(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get',
): Promise<Record<string, unknown>> {
  if (values.uom_id !== undefined && values.uom_id !== false && values.uom_id !== null) {
    return {};
  }
  const row = await externalIdentifierDelegate(tx).findUnique({
    where: { module_name: { module: 'uom', name: 'product_uom_unit' } },
    select: { recordId: true },
  });
  const uomId = row?.recordId;
  if (uomId === null || uomId === undefined) {
    if (mode === 'create') {
      throw new BadRequestException(
        'product.template.uom_id is required: the uom.product_uom_unit reference UoM is not present in this database',
      );
    }
    return {};
  }
  return { uomId };
}

/**
 * product.template (addons/product/models/product_template.py) writes: the
 * editable fields the read surface projects, mapped to the ProductTemplate
 * table. The translated name is written as a language-keyed Json value;
 * list_price is a Decimal column; type, active, sale_ok, purchase_ok and
 * list_price take their Odoo field defaults. serviceTracking ('no') and
 * baseUnitCount (0) satisfy Prisma's required columns with Odoo's defaults.
 */
export const productTemplateWrites: ModelWrites = {
  prismaModel: 'productTemplate',
  columns: {
    default_code: 'defaultCode',
    barcode: 'barcode',
    active: 'active',
    list_price: 'listPrice',
    type: 'type',
    sale_ok: 'saleOk',
    purchase_ok: 'purchaseOk',
  },
  translatedColumns: {
    name: 'name',
  },
  many2one: {
    categ_id: 'categId',
    uom_id: 'uomId',
    company_id: 'companyId',
  },
  defaults: {
    type: 'consu',
    active: true,
    saleOk: true,
    purchaseOk: true,
    listPrice: 1,
    serviceTracking: 'no',
    baseUnitCount: 0,
  },
  defaultValues: productTemplateDefaultValues,
  validateValues: (values) => {
    if ('uom_id' in values && (values.uom_id === false || values.uom_id === null)) {
      throw new BadRequestException('product.template.uom_id is required');
    }
  },
};
