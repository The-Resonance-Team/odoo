import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const jobRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: { en_US: 'Software Engineer' },
  active: true,
  sequence: 10,
  description: { en_US: '<p>Build products</p>' },
  requirements: 'TypeScript',
  noOfRecruitment: 3,
  company: { id: 10n, name: 'Acme' },
  department: { id: 2n, name: { en_US: 'Engineering' } },
  recruiter: { id: 50n, name: 'Alice' },
  employeeType: { id: 4n, name: { en_US: 'Employee' } },
  ...overrides,
});

// Odoo 20: hr.job reads through the generic web model surface.
describe('hr.job adapter', () => {
  test('read projects the core job fields', async () => {
    const prisma = prismaWith({ hrJob: { findMany: async () => [jobRow()] } });

    expect(
      await callModel(prisma, {
        model: 'hr.job',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'display_name',
            'sequence',
            'company_id',
            'department_id',
            'recruiter_id',
            'employee_type_id',
            'description',
            'requirements',
            'no_of_recruitment',
            'active',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'Software Engineer',
        display_name: 'Software Engineer',
        sequence: 10,
        company_id: [10, 'Acme'],
        department_id: [2, 'Engineering'],
        recruiter_id: [50, 'Alice'],
        employee_type_id: [4, 'Employee'],
        description: '<p>Build products</p>',
        requirements: 'TypeScript',
        no_of_recruitment: 3,
        active: true,
      },
    ]);
  });

  test('search_read filters by department and returns projected fields', async () => {
    const prisma = prismaWith({
      hrJob: {
        findMany: async () => [
          jobRow({ id: 7n, name: { en_US: 'Software Engineer' } }),
          jobRow({
            id: 8n,
            name: { en_US: 'Designer' },
            department: { id: 3n, name: { en_US: 'Design' } },
          }),
        ],
      },
    });

    const records = (await callModel(prisma, {
      model: 'hr.job',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['department_id', '=', 3]], fields: ['name', 'department_id'] },
    })) as Record<string, unknown>[];

    expect(records).toEqual([{ id: 8, name: 'Designer', department_id: [3, 'Design'] }]);
  });

  test('missing relations fall back to false', async () => {
    const prisma = prismaWith({
      hrJob: {
        findMany: async () => [
          jobRow({
            id: 9n,
            department: null,
            recruiter: null,
            employeeType: null,
            description: null,
            requirements: null,
            noOfRecruitment: null,
          }),
        ],
      },
    });

    const records = (await callModel(prisma, {
      model: 'hr.job',
      method: 'read',
      args: [
        [9],
        [
          'department_id',
          'recruiter_id',
          'employee_type_id',
          'description',
          'requirements',
          'no_of_recruitment',
        ],
      ],
    })) as Record<string, unknown>[];

    expect(records[0]).toEqual({
      id: 9,
      department_id: false,
      recruiter_id: false,
      employee_type_id: false,
      description: false,
      requirements: false,
      no_of_recruitment: 0,
    });
  });
});
