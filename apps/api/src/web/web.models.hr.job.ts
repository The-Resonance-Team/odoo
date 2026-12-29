import type { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * hr.job (hr_job.py), served from the HrJob table.
 * This is the core HR job position surface; recruitment sidecar fields are not exposed.
 */
export const jobModel: ModelDescriptor = {
  model: 'hr.job',
  order: 'sequence, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Job Position', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    department_id: { type: 'many2one', string: 'Department', relation: 'hr.department' },
    recruiter_id: { type: 'many2one', string: 'Recruiter', relation: 'hr.employee' },
    employee_type_id: { type: 'many2one', string: 'Employee Type', relation: 'hr.employee.type' },
    description: { type: 'html', string: 'Job Description' },
    requirements: { type: 'text', string: 'Requirements' },
    no_of_recruitment: { type: 'integer', string: 'Target' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.hrJob.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        sequence: true,
        description: true,
        requirements: true,
        noOfRecruitment: true,
        company: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        recruiter: { select: { id: true, name: true } },
        employeeType: { select: { id: true, name: true } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });

    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          active: row.active ?? true,
          sequence: row.sequence ?? 10,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          department_id: row.department
            ? [Number(row.department.id), resolveTranslatedText(row.department.name) ?? '']
            : false,
          recruiter_id: row.recruiter
            ? [Number(row.recruiter.id), row.recruiter.name ?? '']
            : false,
          employee_type_id: row.employeeType
            ? [Number(row.employeeType.id), resolveTranslatedText(row.employeeType.name) ?? '']
            : false,
          description: resolveTranslatedText(row.description) ?? false,
          requirements: row.requirements ?? false,
          no_of_recruitment: row.noOfRecruitment ?? 0,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
