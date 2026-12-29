import type { ModelWrites } from './web.writes';

/**
 * res.partner.industry (res_partner.py) writes: the columns the read surface
 * projects. Odoo 20: name/full_name are translated chars; the rewrite stores
 * the written scalar into the JSON column as a plain value.
 */
export const partnerIndustryWrites: ModelWrites = {
  prismaModel: 'partnerIndustry',
  columns: {
    name: 'name',
    full_name: 'fullName',
    active: 'active',
  },
  many2one: {},
  defaults: { active: true },
};
