import { describe, expect, test } from 'bun:test';

import { computeIsFavorite, searchIsFavorite, setFavoriteUserIds, toggleFavorite } from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py
//   _search_is_favorite :81-84, _compute_is_favorite :86-89,
//   _set_favorite_user_ids :97-101, toggle_favorite :1051-1061.
// Odoo cases: project/tests/test_project_base.py:207-260 (search order,
// create/edit favorite from the project form).

describe('searchIsFavorite (project_project.py:81-84)', () => {
  test('the in operator searches the user in favorite_user_ids', () => {
    expect(searchIsFavorite('in', 7n)).toEqual({
      field: 'favorite_user_ids',
      operator: 'in',
      value: [7n],
    });
  });

  test('any other operator is NotImplemented', () => {
    expect(searchIsFavorite('not in', 7n)).toBeNull();
  });
});

describe('computeIsFavorite (project_project.py:86-89)', () => {
  test('a project in the user favorites is favorite', () => {
    expect(computeIsFavorite(4n, [2n, 4n])).toBe(true);
  });

  test('a project outside the user favorites is not favorite', () => {
    expect(computeIsFavorite(4n, [2n])).toBe(false);
  });
});

describe('setFavoriteUserIds (project_project.py:97-101)', () => {
  test('linking an absent user adds it once', () => {
    expect(setFavoriteUserIds(true, 7n, [3n])).toEqual([3n, 7n]);
    expect(setFavoriteUserIds(true, 7n, [3n, 7n])).toEqual([3n, 7n]);
  });

  test('unlinking removes the user', () => {
    expect(setFavoriteUserIds(false, 7n, [3n, 7n])).toEqual([3n]);
  });
});

describe('toggleFavorite (project_project.py:1051-1061)', () => {
  test('followed projects lose the user, others gain it', () => {
    const result = toggleFavorite(
      [
        { id: 1n, favoriteUserIds: [7n, 8n] },
        { id: 2n, favoriteUserIds: [] },
      ],
      7n,
    );
    expect(result).toEqual(
      new Map([
        [1n, [8n]],
        [2n, [7n]],
      ]),
    );
  });

  test('toggling twice restores the initial m2m sets', () => {
    const projects = [
      { id: 1n, favoriteUserIds: [7n] },
      { id: 2n, favoriteUserIds: [] },
    ];
    const once = toggleFavorite(projects, 7n);
    const twice = toggleFavorite(
      [...once].map(([id, favoriteUserIds]) => ({ id, favoriteUserIds })),
      7n,
    );
    expect(twice).toEqual(
      new Map([
        [1n, [7n]],
        [2n, []],
      ]),
    );
  });
});
