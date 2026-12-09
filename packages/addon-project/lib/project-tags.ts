// Pure parts of Odoo 20 project.tags behavior.
// Source: odoo-old/addons/project/models/project_tags.py
//   formatted_read_group :34-39
//   search_read          :41-47
//   arrange_tag_list_by_id :49-66
//   name_search          :68-112
//   name_create          :114-119
// Searches, SQL and `super()` reads stay in the caller: these functions
// reorder or complete already-read rows and build the domain restriction.

export interface TagRecord {
  readonly id: bigint;
  readonly name: string;
  readonly displayName: string;
}

/**
 * `arrange_tag_list_by_id` (project_tags.py:49-66): reorder tag values by a
 * given id sequence in O(n), skipping ids that are not in the list.
 */
export function arrangeTagListById<T extends { readonly id: bigint }>(
  tagList: readonly T[],
  idOrder: readonly bigint[],
): T[] {
  const tagsById = new Map(tagList.map((tag) => [tag.id, tag]));
  const arranged: T[] = [];
  for (const id of idOrder) {
    const tag = tagsById.get(id);
    if (tag !== undefined) {
      arranged.push(tag);
    }
  }
  return arranged;
}

/**
 * `name_search` (project_tags.py:110-111): after the contextual searches, the
 * remaining slots are filled by a regular search when fewer than `limit`
 * tags were found.
 */
export function getRemainingTagSearchLimit(foundCount: number, limit: number): number {
  return foundCount < limit ? limit - foundCount : 0;
}

/**
 * `name_search` (project_tags.py:112): the result is `(id, display_name)`
 * pairs for the sudoed tags.
 */
export function toTagNameSearchResult(
  tags: readonly Pick<TagRecord, 'id' | 'displayName'>[],
): [bigint, string][] {
  return tags.map((tag) => [tag.id, tag.displayName]);
}

/**
 * `name_create` (project_tags.py:114-119): an existing tag with the same name
 * (case-insensitive, surrounding whitespace stripped) is reused instead of
 * created. Odoo uses SQL `=ilike`; the port uses case-insensitive equality,
 * so database collation differences (for example Turkish dotted i) are not
 * reproduced. Pass the tags in the model's `_order = name` to mirror the
 * `search(..., limit=1)` choice when several names differ only by case.
 */
export function findExistingTagByName<T extends { readonly name: string }>(
  tags: readonly T[],
  name: string,
): T | null {
  const needle = name.trim().toLowerCase();
  return tags.find((tag) => tag.name.toLowerCase() === needle) ?? null;
}

export interface DomainLeaf {
  readonly field: string;
  readonly operator: string;
  readonly value: unknown;
}

export interface TagDomainRestriction {
  readonly op: 'and';
  readonly operands: readonly [readonly DomainLeaf[], DomainLeaf];
}

/**
 * `formatted_read_group` (project_tags.py:36-39) and `search_read` (:43-46):
 * when the context has a `project_id`, the domain is ANDed with the tag ids
 * returned by `name_search`. The port returns that tagged AND tree; the ORM
 * evaluation stays in the caller.
 */
export function restrictTagDomain(
  domain: readonly DomainLeaf[] | null,
  tagIds: readonly bigint[],
): TagDomainRestriction {
  return {
    op: 'and',
    operands: [domain ?? [], { field: 'id', operator: 'in', value: [...tagIds] }],
  };
}
