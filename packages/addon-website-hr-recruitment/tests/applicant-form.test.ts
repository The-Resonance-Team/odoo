import { describe, expect, test } from 'bun:test';

import type { RecruitmentStage } from '../index';
import { filterWebsiteFormInput, selectRecruitmentStage } from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/hr_applicant.py
// website_form_input_filter :16-30.

const generic: RecruitmentStage = { id: 1n, fold: false, jobIds: [], sequence: 20 };
const specific: RecruitmentStage = { id: 2n, fold: false, jobIds: [5n], sequence: 10 };
const folded: RecruitmentStage = { id: 3n, fold: true, jobIds: [], sequence: 1 };
const otherJob: RecruitmentStage = { id: 4n, fold: false, jobIds: [6n], sequence: 5 };

describe('selectRecruitmentStage (hr_applicant.py:24-27)', () => {
  test('the lowest sequence of the applicable stages wins', () => {
    // search([...], order='sequence asc', limit=1)
    expect(selectRecruitmentStage([generic, specific, folded, otherJob], 5n)).toBe(specific);
  });

  test('a generic stage applies to every job', () => {
    expect(selectRecruitmentStage([generic], 99n)).toBe(generic);
  });

  test('a folded stage is skipped', () => {
    expect(selectRecruitmentStage([folded], 5n)).toBeNull();
  });

  test('a stage linked to another job is skipped', () => {
    expect(selectRecruitmentStage([otherJob], 5n)).toBeNull();
  });

  test('a sequence tie keeps the input order', () => {
    const first: RecruitmentStage = { id: 1n, fold: false, jobIds: [], sequence: 10 };
    const second: RecruitmentStage = { id: 2n, fold: false, jobIds: [], sequence: 10 };
    expect(selectRecruitmentStage([first, second], 5n)).toBe(first);
  });
});

describe('filterWebsiteFormInput (website_form_input_filter, hr_applicant.py:16-30)', () => {
  test('a partner id drops the posted email and phone', () => {
    expect(
      filterWebsiteFormInput(
        { partner_id: 9n, email_from: 'x@example.com', partner_phone: '123', name: 'A' },
        { jobActive: true, stages: [] },
      ),
    ).toEqual({ ok: true, values: { partner_id: 9n, name: 'A' } });
  });

  test('without a partner id the email and phone are kept', () => {
    expect(
      filterWebsiteFormInput(
        { email_from: 'x@example.com', partner_phone: '123' },
        { jobActive: true, stages: [] },
      ),
    ).toEqual({
      ok: true,
      values: { email_from: 'x@example.com', partner_phone: '123' },
    });
  });

  test('a closed job is refused', () => {
    // if not job.sudo().active: raise UserError(_('The job opportunity has been closed.'))
    expect(
      filterWebsiteFormInput({ job_id: 5n }, { jobActive: false, stages: [specific] }),
    ).toEqual({ ok: false, error: 'The job opportunity has been closed.' });
  });

  test('an open job gets the selected stage', () => {
    expect(
      filterWebsiteFormInput({ job_id: 5n }, { jobActive: true, stages: [generic, specific] }),
    ).toEqual({ ok: true, values: { job_id: 5n, stage_id: 2n } });
  });

  test('no applicable stage leaves stage_id unset', () => {
    expect(filterWebsiteFormInput({ job_id: 5n }, { jobActive: true, stages: [otherJob] })).toEqual(
      { ok: true, values: { job_id: 5n } },
    );
  });

  test('a falsy job id skips the job branch', () => {
    // if values.get('job_id'):
    expect(filterWebsiteFormInput({ job_id: 0n }, { jobActive: false, stages: [] })).toEqual({
      ok: true,
      values: { job_id: 0n },
    });
  });

  test('the input values are not mutated', () => {
    const values = { partner_id: 9n, email_from: 'x@example.com' };
    filterWebsiteFormInput(values, { jobActive: true, stages: [] });
    expect(values).toEqual({ partner_id: 9n, email_from: 'x@example.com' });
  });
});
