import { describe, expect, test } from 'bun:test';

import {
  companyCourseCounts,
  partnerChannelValues,
  partnerCoursesActionDomain,
  partnerCoursesSearchDomain,
} from '../index';

// Odoo 20 source: website_slides/models/res_partner.py:30-95. Odoo cases:
// tests/test_res_partner.py (test_descendants_courses).

describe('partnerChannelValues (:30-43)', () => {
  test('courses are every non-invited status, completed ones are separated', () => {
    expect(
      partnerChannelValues({ joined: [1n], ongoing: [2n], completed: [3n], invited: [4n] }),
    ).toEqual({ slideChannelIds: [1n, 2n, 3n], slideChannelCompletedIds: [3n] });
  });

  test('no membership is empty', () => {
    expect(partnerChannelValues({})).toEqual({ slideChannelIds: [], slideChannelCompletedIds: [] });
  });
});

describe('companyCourseCounts (:60-84)', () => {
  // test_descendants_courses: parent company > child company > parent
  // individual > child individual, with course enrollments 1, 2, 1 and 1.
  const partners = [
    { id: 1n, parentId: null },
    { id: 2n, parentId: 1n },
    { id: 3n, parentId: 2n },
    { id: 4n, parentId: 3n },
  ];
  const enrollmentCounts = [
    { partnerId: 1n, count: 1 },
    { partnerId: 2n, count: 2 },
    { partnerId: 3n, count: 1 },
    { partnerId: 4n, count: 1 },
  ];

  test('a company counts its own and its descendants courses', () => {
    expect([...companyCourseCounts({ partners, enrollmentCounts }).entries()]).toEqual([
      [1n, 5],
      [2n, 4],
      [3n, 2],
      [4n, 1],
    ]);
  });

  test('only the requested partners accumulate', () => {
    expect([
      ...companyCourseCounts({ partners: [partners[3]!], enrollmentCounts }).entries(),
    ]).toEqual([[4n, 1]]);
  });
});

describe('search and action domains (:45-57,86-95)', () => {
  test('the outer membership search domain', () => {
    expect(partnerCoursesSearchDomain([1n, 2n])).toEqual([['id', 'in', [1n, 2n]]]);
  });

  test('the courses action shows non-invited descendants', () => {
    expect(partnerCoursesActionDomain([1n])).toEqual([
      ['member_status', '!=', 'invited'],
      ['partner_id', 'child_of', [1n]],
    ]);
  });
});
