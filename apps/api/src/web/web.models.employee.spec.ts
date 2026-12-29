import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const employeeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  name: 'Jane Doe',
  active: true,
  company: { id: 1n, name: 'Acme' },
  currentVersion: {
    jobTitle: 'Engineer',
    department: { id: 3n, name: { en_US: 'R&D' } },
    job: { id: 4n, name: { en_US: 'Software Engineer' } },
  },
  workEmail: 'jane@example.com',
  workPhone: '+123456789',
  mobilePhone: false,
  parent: { id: 2n, name: 'Manager' },
  coach: null,
  workContact: { id: 20n, name: 'Jane Doe' },
  user: { id: 7n, partner: { name: 'Jane Doe' }, login: 'jane' },
  ...overrides,
});

// Odoo 20: hr.employee reads through the generic model surface.
describe('hr.employee adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ hrEmployee: { findMany: async () => [employeeRow()] } });
    expect(
      await callModel(prisma, {
        model: 'hr.employee',
        method: 'read',
        args: [
          [10],
          ['name', 'display_name', 'company_id', 'department_id', 'job_id', 'work_email'],
        ],
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Jane Doe',
        display_name: 'Jane Doe',
        company_id: [1, 'Acme'],
        department_id: [3, 'R&D'],
        job_id: [4, 'Software Engineer'],
        work_email: 'jane@example.com',
      },
    ]);
  });

  test('version-backed fields fall back when the current version is missing', async () => {
    const prisma = prismaWith({
      hrEmployee: {
        findMany: async () => [
          employeeRow({
            currentVersion: null,
            parent: null,
            coach: null,
            workContact: null,
            user: null,
            workEmail: null,
            workPhone: null,
            mobilePhone: null,
            active: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'hr.employee',
      method: 'read',
      args: [
        [10],
        [
          'department_id',
          'job_id',
          'job_title',
          'parent_id',
          'coach_id',
          'work_contact_id',
          'user_id',
          'work_email',
          'active',
        ],
      ],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 10,
      department_id: false,
      job_id: false,
      job_title: false,
      parent_id: false,
      coach_id: false,
      work_contact_id: false,
      user_id: false,
      work_email: false,
      active: true,
    });
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      hrEmployee: {
        findMany: async () => [
          employeeRow({ id: 10n, name: 'Jane Doe' }),
          employeeRow({ id: 11n, name: 'John Smith', workEmail: 'john@example.com' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'hr.employee',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'John Smith']], fields: ['name', 'work_email'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, name: 'John Smith', work_email: 'john@example.com' }]);
  });
});
