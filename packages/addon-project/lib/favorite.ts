// Pure ports of Odoo 20 project.project favorite behavior.
// Source: odoo-old/addons/project/models/project_project.py
//   _search_is_favorite       :81-84
//   _compute_is_favorite      :86-89
//   _compute_sql_is_favorite  :91-96  (SQL, not ported)
//   _set_favorite_user_ids    :97-101
//   toggle_favorite           :1051-1061
// `favorite_user_ids` is a m2m to res.users; the ORM write (Command.link /
// Command.unlink) and `self.sudo()` stay in the caller.

export interface FavoriteDomainCondition {
  readonly field: 'favorite_user_ids';
  readonly operator: 'in';
  readonly value: readonly bigint[];
}

/**
 * `_search_is_favorite` (project_project.py:81-84): only the `in` operator is
 * supported; any other operator returns `NotImplemented` (null here).
 */
export function searchIsFavorite(operator: string, userId: bigint): FavoriteDomainCondition | null {
  if (operator !== 'in') {
    return null;
  }
  return { field: 'favorite_user_ids', operator: 'in', value: [userId] };
}

/**
 * `_compute_is_favorite` (project_project.py:86-89): a project is favorite
 * when it is in the current user's `favorite_project_ids`.
 */
export function computeIsFavorite(
  projectId: bigint,
  favoriteProjectIds: readonly bigint[],
): boolean {
  return favoriteProjectIds.includes(projectId);
}

/**
 * `_set_favorite_user_ids` (project_project.py:97-101): `Command.link` and
 * `Command.unlink` are set semantics on the m2m, so linking is idempotent.
 * The m2m read order is the database's, not the port's.
 */
export function setFavoriteUserIds(
  isFavorite: boolean,
  userId: bigint,
  favoriteUserIds: readonly bigint[],
): bigint[] {
  const withoutUser = favoriteUserIds.filter((id) => id !== userId);
  return isFavorite ? [...withoutUser, userId] : withoutUser;
}

export interface FavoriteProject {
  readonly id: bigint;
  readonly favoriteUserIds: readonly bigint[];
}

/**
 * `toggle_favorite` (project_project.py:1051-1061): projects the user already
 * follows lose the link, the others gain it.
 */
export function toggleFavorite(
  projects: readonly FavoriteProject[],
  userId: bigint,
): Map<bigint, bigint[]> {
  const result = new Map<bigint, bigint[]>();
  for (const project of projects) {
    const isFavorite = project.favoriteUserIds.includes(userId);
    result.set(project.id, setFavoriteUserIds(!isFavorite, userId, project.favoriteUserIds));
  }
  return result;
}
