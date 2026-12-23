import type { ModelWrites, WriteClient } from './web.writes';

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

/**
 * res.partner (res_partner.py) writes: the columns the read surface projects,
 * plus the stored complete_name and commercial_partner_id computes.
 */
export const partnerWrites: ModelWrites = {
  prismaModel: 'partner',
  columns: {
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
  },
  many2one: {
    country_id: 'countryId',
    state_id: 'regionId',
    parent_id: 'parentId',
    company_id: 'companyId',
  },
  defaults: { type: 'contact', active: true, isCompany: false, color: 0 },
  afterCreate: (tx, id) => syncPartnerComputes(tx, [id]),
  afterWrite: syncPartnerComputes,
};
