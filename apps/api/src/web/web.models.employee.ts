import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * hr.employee (hr_employee.py), served from the HrEmployee table. The
 * department and job come from the current version; display_name follows the
 * employee name.
 */
export const employeeModel: ModelDescriptor = {
  model: 'hr.employee',
  order: 'name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Employee Name' },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    department_id: { type: 'many2one', string: 'Department', relation: 'hr.department' },
    job_id: { type: 'many2one', string: 'Job Position', relation: 'hr.job' },
    job_title: { type: 'char', string: 'Job Title' },
    work_email: { type: 'char', string: 'Work Email' },
    work_phone: { type: 'char', string: 'Work Phone' },
    mobile_phone: { type: 'char', string: 'Work Mobile' },
    parent_id: { type: 'many2one', string: 'Manager', relation: 'hr.employee' },
    coach_id: { type: 'many2one', string: 'Coach', relation: 'hr.employee' },
    work_contact_id: { type: 'many2one', string: 'Work Contact', relation: 'res.partner' },
    user_id: { type: 'many2one', string: 'User', relation: 'res.users' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.hrEmployee.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        company: { select: { id: true, name: true } },
        currentVersion: {
          select: {
            jobTitle: true,
            department: { select: { id: true, name: true } },
            job: { select: { id: true, name: true } },
          },
        },
        workEmail: true,
        workPhone: true,
        mobilePhone: true,
        parent: { select: { id: true, name: true } },
        coach: { select: { id: true, name: true } },
        workContact: { select: { id: true, name: true } },
        user: { select: { id: true, partner: { select: { name: true } }, login: true } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = row.name ?? '';
        const department = row.currentVersion?.department ?? null;
        const job = row.currentVersion?.job ?? null;
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          active: row.active ?? true,
          company_id: [Number(row.company.id), row.company.name],
          department_id: department
            ? [Number(department.id), resolveTranslatedText(department.name) ?? '']
            : false,
          job_id: job ? [Number(job.id), resolveTranslatedText(job.name) ?? ''] : false,
          job_title: row.currentVersion?.jobTitle ?? false,
          work_email: row.workEmail ?? false,
          work_phone: row.workPhone ?? false,
          mobile_phone: row.mobilePhone ?? false,
          parent_id: row.parent ? [Number(row.parent.id), row.parent.name ?? ''] : false,
          coach_id: row.coach ? [Number(row.coach.id), row.coach.name ?? ''] : false,
          work_contact_id: row.workContact
            ? [Number(row.workContact.id), row.workContact.name ?? '']
            : false,
          user_id: row.user
            ? [Number(row.user.id), row.user.partner.name ?? row.user.login]
            : false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
