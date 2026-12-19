// Odoo 20 source: odoo-old/addons/crm_sale_project/models/crm_lead.py:11-35
// (_compute_project_count and _compute_task_count). No Odoo test covers the
// counters; the expected values follow the read_group domains.
import { describe, expect, test } from 'bun:test';

import { computeLeadTaskCounts, computeProjectCounts } from '../index';

const projects = [
  { id: 1n, leadId: 10n },
  { id: 2n, leadId: 10n },
  { id: 3n, leadId: 20n },
  { id: 4n, leadId: 30n },
  { id: 5n, leadId: null },
];

describe('computeProjectCounts (crm_lead.py:11-22)', () => {
  test('counts projects per lead and defaults missing leads to 0', () => {
    expect(computeProjectCounts([10n, 20n, 40n], projects)).toEqual(
      new Map([
        [10n, 2],
        [20n, 1],
        [40n, 0],
      ]),
    );
  });

  test('projects of leads outside the batch do not leak into it', () => {
    expect(computeProjectCounts([10n], projects)).toEqual(new Map([[10n, 2]]));
  });

  test('a project without a lead counts nowhere', () => {
    expect(computeProjectCounts([10n], [{ id: 5n, leadId: null }]).get(10n)).toBe(0);
  });
});

describe('computeLeadTaskCounts (crm_lead.py:24-35)', () => {
  const tasks = [
    { projectId: 1n },
    { projectId: 1n },
    { projectId: 2n },
    { projectId: 3n },
    { projectId: 4n },
    { projectId: 5n },
    { projectId: 99n },
  ];

  test('tasks are grouped by their project lead', () => {
    expect(computeLeadTaskCounts([10n, 20n, 40n], projects, tasks)).toEqual(
      new Map([
        [10n, 3],
        [20n, 1],
        [40n, 0],
      ]),
    );
  });

  test('tasks of projects without a lead or outside the lead batch count nowhere', () => {
    // project 4 belongs to lead 30, not in the batch; project 5 has no lead;
    // project 99 is unknown.
    expect(computeLeadTaskCounts([10n], projects, tasks)).toEqual(new Map([[10n, 3]]));
  });
});
