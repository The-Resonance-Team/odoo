import { describe, expect, test } from 'bun:test';

import {
  buildAttachmentValues,
  buildTaskCreateResult,
  buildTaskCreateValues,
  checkTaskCreateAccess,
  computeTaskCreateSubject,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   task_create :143-179. No Odoo test covers it; the cases derive from the source.

describe('checkTaskCreateAccess (:147-155)', () => {
  test('a missing project is reported first', () => {
    expect(
      checkTaskCreateAccess({ projectExists: false, partnerId: 1n, partnerExists: false }),
    ).toBe('project_not_found');
  });

  test('a given partner must exist', () => {
    expect(
      checkTaskCreateAccess({ projectExists: true, partnerId: 1n, partnerExists: false }),
    ).toBe('partner_not_found');
  });

  test('an existing project and partner pass', () => {
    expect(
      checkTaskCreateAccess({ projectExists: true, partnerId: 1n, partnerExists: true }),
    ).toBeNull();
  });

  test('without a partner id the partner is searched or created', () => {
    expect(
      checkTaskCreateAccess({ projectExists: true, partnerId: null, partnerExists: false }),
    ).toBeNull();
    expect(
      checkTaskCreateAccess({ projectExists: true, partnerId: 0n, partnerExists: false }),
    ).toBeNull();
  });
});

describe('computeTaskCreateSubject (:157-158)', () => {
  test('a non-empty subject is kept', () => {
    expect(computeTaskCreateSubject('Report', 'Alice')).toBe('Report');
  });

  test('an empty subject becomes Task for the partner', () => {
    expect(computeTaskCreateSubject('', 'Alice')).toBe('Task for Alice');
    expect(computeTaskCreateSubject(null, 'Alice')).toBe('Task for Alice');
    expect(computeTaskCreateSubject(undefined, 'Alice')).toBe('Task for Alice');
  });
});

describe('buildTaskCreateValues (:160-166)', () => {
  test('the create values link the current user', () => {
    expect(
      buildTaskCreateValues({
        name: 'Report',
        partnerId: 2n,
        description: '<p>Body</p>',
        projectId: 3n,
        userId: 4n,
      }),
    ).toEqual({
      name: 'Report',
      partner_id: 2n,
      description: '<p>Body</p>',
      project_id: 3n,
      user_ids: [[4, 4n]],
    });
  });
});

describe('buildAttachmentValues (:168-174)', () => {
  test('no attachments creates nothing', () => {
    expect(buildAttachmentValues(null, 'project.task', 1n)).toEqual([]);
    expect(buildAttachmentValues(undefined, 'project.task', 1n)).toEqual([]);
    expect(buildAttachmentValues([], 'project.task', 1n)).toEqual([]);
  });

  test('each attachment is an ir.attachment dict', () => {
    expect(
      buildAttachmentValues(
        [
          { name: 'a.pdf', content: 'QUJD' },
          { name: null, content: 'REVG' },
        ],
        'project.task',
        7n,
      ),
    ).toEqual([
      { name: 'a.pdf', raw: 'QUJD', res_model: 'project.task', res_id: 7n },
      { name: 'attachment', raw: 'REVG', res_model: 'project.task', res_id: 7n },
    ]);
  });

  test('an empty name falls back to attachment', () => {
    expect(buildAttachmentValues([{ name: '', content: 'x' }], 'm', 1n)[0]?.name).toBe(
      'attachment',
    );
  });
});

describe('buildTaskCreateResult (:176-179)', () => {
  test('the formatted task carries the partner image', () => {
    expect(
      buildTaskCreateResult(
        { id: 1n, name: 'Task', projectName: 'Project', partnerId: 2n },
        'data:image/png;base64,AAA',
      ),
    ).toEqual({
      id: 1n,
      name: 'Task',
      project_name: 'Project',
      partner_id: 2n,
      partner_image: 'data:image/png;base64,AAA',
    });
  });
});
