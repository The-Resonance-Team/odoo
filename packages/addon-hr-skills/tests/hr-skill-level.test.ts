import { describe, expect, test } from 'bun:test';
import {
  LEVEL_PROGRESS_RANGE_MESSAGE,
  checkLevelProgress,
  compareSkillLevelOrder,
  computeSkillLevelId,
  computeTechnicalIsNewDefault,
  getDefaultLevelClearIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_skill_level.py
//   _order :10, defaults :12-15, _check_level_progress :23-26,
//   _compute_technical_is_new_default :30-31, create :33-39, write :41-45.
// Default-level selection: hr_individual_skill_mixin.py:241-247.
// Odoo cases: tests/test_resource.py:28-49 (ten levels with alternating
// defaults end with exactly one), tests/test_ui.py:36-43 and
// static/tests/tours/skills_type_tours.js (the last checked level wins).

describe('compareSkillLevelOrder (_order = "level_progress", :10)', () => {
  // data/hr_skill_data.xml lists the Languages levels A1 10, A2 40, B1 60,
  // B2 75, C1 85, C2 100 in this order. No Odoo test asserts the order.
  test('levels sort by progressing level', () => {
    const levels = [
      { levelProgress: 100 },
      { levelProgress: 10 },
      { levelProgress: 60 },
      { levelProgress: 40 },
    ];
    expect(levels.sort(compareSkillLevelOrder).map((level) => level.levelProgress)).toEqual([
      10, 40, 60, 100,
    ]);
  });

  test('a NULL progress sorts last like PostgreSQL ASC', () => {
    const levels = [{ levelProgress: null }, { levelProgress: 50 }, { levelProgress: 0 }];
    expect(levels.sort(compareSkillLevelOrder).map((level) => level.levelProgress)).toEqual([
      0,
      50,
      null,
    ]);
  });
});

describe('checkLevelProgress (_check_level_progress, :23-26)', () => {
  test('a progress inside 0..100 is accepted', () => {
    expect(checkLevelProgress(0)).toBeNull();
    expect(checkLevelProgress(50)).toBeNull();
    expect(checkLevelProgress(100)).toBeNull();
  });

  test('a progress outside 0..100 is rejected', () => {
    expect(checkLevelProgress(-1)).toBe(LEVEL_PROGRESS_RANGE_MESSAGE);
    expect(checkLevelProgress(101)).toBe(LEVEL_PROGRESS_RANGE_MESSAGE);
    expect(checkLevelProgress(Number.NaN)).toBe(LEVEL_PROGRESS_RANGE_MESSAGE);
  });

  test('an unset progress passes the SQL check', () => {
    // NULL BETWEEN 0 AND 100 is NULL, which PostgreSQL accepts.
    expect(checkLevelProgress(null)).toBeNull();
  });
});

describe('computeTechnicalIsNewDefault (_compute_technical_is_new_default, :30-31)', () => {
  test('the compute always yields false', () => {
    expect(computeTechnicalIsNewDefault()).toBe(false);
  });
});

describe('computeSkillLevelId (_compute_skill_level_id, mixin :241-247)', () => {
  const languages = [
    { id: 1n, name: 'Level 1', levelProgress: 0, defaultLevel: true },
    { id: 2n, name: 'Level 2', levelProgress: 0, defaultLevel: false },
    { id: 3n, name: 'Level 3', levelProgress: 0, defaultLevel: false },
  ];

  test('the default level is selected', () => {
    expect(computeSkillLevelId(10n, languages)).toBe(1n);
  });

  test('without a default the first level in _order is selected', () => {
    expect(
      computeSkillLevelId(10n, [
        { id: 2n, name: 'Level 2', levelProgress: 0, defaultLevel: false },
        { id: 3n, name: 'Level 3', levelProgress: 0, defaultLevel: false },
      ]),
    ).toBe(2n);
  });

  test('several defaults keep the first in _order', () => {
    expect(
      computeSkillLevelId(10n, [
        { id: 2n, name: 'Level 2', levelProgress: 0, defaultLevel: true },
        { id: 3n, name: 'Level 3', levelProgress: 0, defaultLevel: true },
      ]),
    ).toBe(2n);
  });

  test('no skill or no level leaves the level empty', () => {
    expect(computeSkillLevelId(null, languages)).toBeNull();
    expect(computeSkillLevelId(10n, [])).toBeNull();
  });
});

describe('getDefaultLevelClearIds (create :33-39, write :41-45)', () => {
  test('every other level of the type is cleared', () => {
    expect(getDefaultLevelClearIds(2n, [{ id: 1n }, { id: 2n }, { id: 3n }])).toEqual([1n, 3n]);
  });

  // tests/test_resource.py:33-49 sets default_level = x % 2 while creating
  // ten levels. Odoo creates them all first, then clears the others for each
  // default in create order; the clearing write updates the cache, so later
  // defaults of the batch read as false and exactly the first one survives.
  test('the Odoo test_resource sequence ends with the first default', () => {
    const levels = new Map<bigint, boolean>();
    for (let x = 0; x < 10; x += 1) {
      levels.set(BigInt(x), x % 2 === 1);
    }
    for (const id of [...levels.keys()]) {
      if (!levels.get(id)) continue;
      for (const cleared of getDefaultLevelClearIds(
        id,
        [...levels.keys()].map((levelId) => ({ id: levelId })),
      )) {
        levels.set(cleared, false);
      }
    }
    expect([...levels.entries()].filter(([, isDefault]) => isDefault)).toEqual([[1n, true]]);
  });

  // tests/test_ui.py:36-43: the tour checks Beginner, Intermediate and Expert,
  // then checks Beginner and Intermediate again; the final default is
  // Intermediate (static/tests/tours/skills_type_tours.js:41-83).
  test('the Odoo tour sequence ends on Intermediate', () => {
    const levels = new Map<bigint, boolean>([
      [1n, false],
      [2n, false],
      [3n, false],
    ]);
    for (const checked of [1n, 2n, 3n, 1n, 2n]) {
      levels.set(checked, true);
      for (const cleared of getDefaultLevelClearIds(
        checked,
        [...levels.keys()].map((id) => ({ id })),
      )) {
        levels.set(cleared, false);
      }
    }
    expect([...levels.entries()].filter(([, isDefault]) => isDefault).map(([id]) => id)).toEqual([
      2n,
    ]);
  });
});
