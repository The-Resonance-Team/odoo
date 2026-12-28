import type { ModelWrites } from './web.writes';

/**
 * res.company (res_company.py) writes: basic scalar fields and core relations
 * the read surface projects. No stored computes are maintained by this write.
 */
export const companyWrites: ModelWrites = {
  prismaModel: 'company',
  columns: {
    name: 'name',
    email: 'email',
    phone: 'phone',
    active: 'active',
    sequence: 'sequence',
  },
  many2one: {
    currency_id: 'currencyId',
    parent_id: 'parentId',
    partner_id: 'partnerId',
  },
  defaults: { active: true, sequence: 10 },
};
