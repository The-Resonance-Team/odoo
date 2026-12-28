import type { ModelWrites } from './web.writes';

/**
 * res.groups (res_groups.py) writes: the scalar and many2one columns the
 * read surface projects. The x2many relations (implied_ids, user_ids) are
 * not writable by the generic engine.
 */
export const groupWrites: ModelWrites = {
  prismaModel: 'role',
  columns: {
    name: 'name',
    sequence: 'sequence',
  },
  many2one: {
    privilege_id: 'privilegeId',
  },
  defaults: { sequence: 10 },
};
