import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** The partner columns the stored computes read and write. */
interface PartnerComputeRow {
  readonly id: bigint;
  readonly name: string | null;
  readonly parentId: bigint | null;
  readonly parent: {
    readonly id: bigint;
    readonly name: string | null;
    readonly completeName: string | null;
    readonly commercialPartnerId: bigint | null;
  } | null;
}

interface PartnerComputeDelegate {
  findMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
    readonly select: Record<string, unknown>;
  }): Promise<PartnerComputeRow[]>;
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

function partnerDelegate(tx: WriteClient): PartnerComputeDelegate {
  const delegate = tx.partner;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate partner is missing');
  }
  return delegate as PartnerComputeDelegate;
}

/**
 * Recompute the stored partner columns the read surface projects:
 * complete_name (parent's complete name + ' / ' + name, else name) and
 * commercial_partner_id (the parent's commercial partner, else the record).
 * Odoo 20: res_partner.py, _compute_complete_name and _compute_commercial_partner.
 */
export async function syncPartnerComputes(tx: WriteClient, ids: readonly bigint[]): Promise<void> {
  if (ids.length === 0) return;
  const partner = partnerDelegate(tx);
  const rows = await partner.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      name: true,
      parentId: true,
      parent: {
        select: { id: true, name: true, completeName: true, commercialPartnerId: true },
      },
    },
  });
  await Promise.all(
    rows.map((row) => {
      const parent = row.parent;
      const completeName =
        parent === null
          ? (row.name ?? '')
          : `${parent.completeName ?? parent.name ?? ''} / ${row.name ?? ''}`;
      const commercialPartnerId =
        parent === null ? row.id : (parent.commercialPartnerId ?? parent.id);
      return partner.update({ where: { id: row.id }, data: { completeName, commercialPartnerId } });
    }),
  );
}

/** res.partner field metadata, shared by fields_get and one2many comodel commands. */
export const partnerFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Name' },
  display_name: { type: 'char', string: 'Display Name' },
  complete_name: { type: 'char', string: 'Complete Name' },
  type: {
    type: 'selection',
    string: 'Address Type',
    selection: [
      ['contact', 'Contact'],
      ['invoice', 'Invoice Address'],
      ['delivery', 'Delivery Address'],
      ['other', 'Other Address'],
    ],
  },
  active: { type: 'boolean', string: 'Active' },
  is_company: { type: 'boolean', string: 'Is a Company' },
  parent_id: { type: 'many2one', string: 'Related Company', relation: 'res.partner' },
  commercial_partner_id: {
    type: 'many2one',
    string: 'Commercial Entity',
    relation: 'res.partner',
  },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
  email: { type: 'char', string: 'Email' },
  phone: { type: 'char', string: 'Phone' },
  street: { type: 'char', string: 'Street' },
  street2: { type: 'char', string: 'Street2' },
  zip: { type: 'char', string: 'Zip' },
  city: { type: 'char', string: 'City' },
  state_id: { type: 'many2one', string: 'State', relation: 'res.country.state' },
  country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
  vat: { type: 'char', string: 'Tax ID' },
  website: { type: 'char', string: 'Website Link' },
  function: { type: 'char', string: 'Job Position' },
  lang: { type: 'selection', string: 'Language' },
  tz: { type: 'selection', string: 'Timezone' },
  color: { type: 'integer', string: 'Color Index' },
  category_id: { type: 'many2many', string: 'Tags', relation: 'res.partner.category' },
  child_ids: { type: 'one2many', string: 'Related Contacts', relation: 'res.partner' },
};

/** res.partner scalar and many2one columns shared by partner writes and child commands. */
const partnerColumns = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  street: 'street',
  street2: 'street2',
  zip: 'postalCode',
  city: 'city',
  vat: 'taxIdentifier',
  website: 'website',
  function: 'jobTitle',
  lang: 'language',
  tz: 'timezone',
  color: 'color',
  type: 'type',
  active: 'active',
  is_company: 'isCompany',
};

const partnerMany2one = {
  country_id: 'countryId',
  state_id: 'regionId',
  parent_id: 'parentId',
  company_id: 'companyId',
};

const partnerDefaults = { type: 'contact', active: true, isCompany: false, color: 0 };

/**
 * res.partner as the comodel of res.partner.child_ids: the inverse parent_id
 * is supplied by the one2many command, and its other writable fields can be
 * set by CREATE(0) and UPDATE(1).
 * Odoo 20: res_partner.py:306, child_ids = fields.One2many('res.partner',
 * 'parent_id', string='Related Contacts', domain=[('active', '=', True)],
 * context={'active_test': False}).
 */
const partnerTarget: RelationTargetWrites = {
  prismaModel: 'partner',
  fields: partnerFields,
  columns: partnerColumns,
  many2one: partnerMany2one,
  defaults: partnerDefaults,
};

/**
 * res.partner.category (res_partner.py): the comodel of res.partner.category_id.
 * Its values are used by many2many CREATE(0) and UPDATE(1) commands.
 * Odoo 20: ResPartnerCategory.name (translated, required), color, active,
 * parent_id; active defaults to true.
 */
const partnerCategoryTarget: RelationTargetWrites = {
  prismaModel: 'partnerCategory',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    color: { type: 'integer', string: 'Color Index' },
    active: { type: 'boolean', string: 'Active' },
    parent_id: { type: 'many2one', string: 'Category', relation: 'res.partner.category' },
  },
  columns: { name: 'name', color: 'color', active: 'active' },
  many2one: { parent_id: 'parentId' },
  defaults: { active: true },
};

/**
 * res.partner (res_partner.py) writes: the columns the read surface projects,
 * the category_id many2many and child_ids one2many relations, and the stored
 * complete_name and commercial_partner_id computes.
 * Odoo 20: category_id = fields.Many2many('res.partner.category',
 * column1='partner_id', column2='category_id', string='Tags').
 */
export const partnerWrites: ModelWrites = {
  prismaModel: 'partner',
  columns: partnerColumns,
  many2one: partnerMany2one,
  defaults: partnerDefaults,
  many2many: {
    category_id: {
      joinModel: 'partnerCategoryMember',
      joinParentColumn: 'partnerId',
      joinRelatedColumn: 'categoryId',
      target: partnerCategoryTarget,
    },
  },
  one2many: {
    child_ids: {
      comodel: 'partner',
      inverseColumn: 'parentId',
      target: partnerTarget,
    },
  },
  afterCreate: (tx, id) => syncPartnerComputes(tx, [id]),
  afterWrite: syncPartnerComputes,
};
