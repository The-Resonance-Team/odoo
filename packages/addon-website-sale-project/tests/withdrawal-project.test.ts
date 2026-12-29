import { describe, expect, test } from 'bun:test';

import {
  addProjectFieldToRequestWithdrawalForm,
  planWithdrawalTaskComment,
  planWithdrawalTaskCreation,
  REQUEST_WITHDRAWAL_PROJECT_FIELD,
  WEBSITE_SALE_PROJECT_FORMBUILDER_WHITELIST,
  withdrawalProjectBlacklistedFields,
  withdrawalRequestSignatureFields,
  WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS,
} from '../index';

// Odoo source: odoo-old/addons/website_sale_project/ (pinned 67611077d3ee).
// The addon has no tests/ directory, so these cases are derived from its source
// and from the cited Odoo base helpers.

describe('withdrawalProjectBlacklistedFields (models/withdrawal_request.py:18-19)', () => {
  test('appends project_id and task_id to super()', () => {
    const base = ['id', 'display_name', 'recipient_emails'];
    expect(WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS).toEqual(['project_id', 'task_id']);
    expect(withdrawalProjectBlacklistedFields(base)).toEqual([
      'id',
      'display_name',
      'recipient_emails',
      'project_id',
      'task_id',
    ]);
    expect(base).toEqual(['id', 'display_name', 'recipient_emails']);
  });

  test('keeps duplicates, matching Odoo list unpacking', () => {
    expect(withdrawalProjectBlacklistedFields(['project_id'])).toEqual([
      'project_id',
      'project_id',
      'task_id',
    ]);
    expect(withdrawalProjectBlacklistedFields([])).toEqual(['project_id', 'task_id']);
  });
});

describe('planWithdrawalTaskCreation (models/withdrawal_request.py:21-34)', () => {
  const base = {
    orderReference: 'SO001',
    logMessage: 'Withdrawal Requested\nReason: wrong item',
  };

  test('plans the project.task values when a project is configured (:26-33)', () => {
    expect(planWithdrawalTaskCreation({ ...base, projectId: 42 })).toEqual({
      name: 'Withdrawal Request SO001',
      projectId: 42,
      description: '<p>Withdrawal Requested<br>\nReason: wrong item</p>',
    });
  });

  test('supports bigint project ids', () => {
    expect(planWithdrawalTaskCreation({ ...base, projectId: 9007199254740993n })).toEqual({
      name: 'Withdrawal Request SO001',
      projectId: 9007199254740993n,
      description: '<p>Withdrawal Requested<br>\nReason: wrong item</p>',
    });
  });

  test('plans no task without a project or for the id-0 sentinel (:26)', () => {
    expect(planWithdrawalTaskCreation({ ...base, projectId: null })).toBeNull();
    expect(planWithdrawalTaskCreation({ ...base, projectId: undefined })).toBeNull();
    expect(planWithdrawalTaskCreation({ ...base, projectId: 0 })).toBeNull();
    expect(planWithdrawalTaskCreation({ ...base, projectId: 0n })).toBeNull();
  });

  test('escapes HTML and converts newlines like nl2br_enclose(log_message, "p") (:32)', () => {
    const task = planWithdrawalTaskCreation({
      projectId: 7,
      orderReference: 'S-0001',
      logMessage: '<b>A & B</b>\r\n"quoted" \'single\'\n\nlast',
    });
    expect(task?.description).toBe(
      '<p>&lt;b&gt;A &amp; B&lt;/b&gt;\r<br>\n&#34;quoted&#34; &#39;single&#39;<br>\n<br>\nlast</p>',
    );
  });

  test('wraps an empty message in an empty paragraph', () => {
    expect(
      planWithdrawalTaskCreation({ projectId: 7, orderReference: 'S-0001', logMessage: '' })
        ?.description,
    ).toBe('<p></p>');
  });
});

describe('planWithdrawalTaskComment (models/withdrawal_request.py:36-45)', () => {
  const mail = { subject: 'Your withdrawal', body: '<p>Confirmed</p>' };

  test('plans a chatter comment on the task when task_id is set (:39-45)', () => {
    expect(planWithdrawalTaskComment({ ...mail, taskId: 91 })).toEqual({
      taskId: 91,
      subject: 'Your withdrawal',
      body: '<p>Confirmed</p>',
      messageType: 'comment',
      subtypeXmlid: 'mail.mt_comment',
    });
  });

  test('plans no task comment without a task (:39)', () => {
    expect(planWithdrawalTaskComment({ ...mail, taskId: null })).toBeNull();
    expect(planWithdrawalTaskComment({ ...mail, taskId: undefined })).toBeNull();
  });

  test('treats task id 0 as set, matching Odoo if self.task_id recordset truthiness', () => {
    expect(planWithdrawalTaskComment({ ...mail, taskId: 0 })?.taskId).toBe(0);
  });
});

describe('withdrawalRequestSignatureFields (models/withdrawal_request.py:51-56)', () => {
  test("appends 'project_id' for withdrawal.request only (:54-55)", () => {
    expect(withdrawalRequestSignatureFields('withdrawal.request', ['recipient_emails'])).toEqual([
      'recipient_emails',
      'project_id',
    ]);
    expect(withdrawalRequestSignatureFields('sale.order', ['recipient_emails'])).toEqual([
      'recipient_emails',
    ]);
    expect(withdrawalRequestSignatureFields('withdrawal.request', [])).toEqual(['project_id']);
  });
});

describe('form editor extension (static/src/website_builder/website_sale_project_form_editor.js:5-22)', () => {
  test('exports the exact project_id field descriptor (:13-20)', () => {
    expect(REQUEST_WITHDRAWAL_PROJECT_FIELD).toEqual({
      name: 'project_id',
      type: 'many2one',
      relation: 'project.project',
      string: 'Project',
      domain: [['is_template', '=', false]],
      createAction: 'project.open_view_project_all',
    });
  });

  test('appends the field and preserves the other action info (:9-21)', () => {
    const info = {
      name: 'Request Withdrawal',
      fields: [{ name: 'email', type: 'char' }],
    };
    const result = addProjectFieldToRequestWithdrawalForm(info);
    expect(result).toEqual({
      name: 'Request Withdrawal',
      fields: [{ name: 'email', type: 'char' }, REQUEST_WITHDRAWAL_PROJECT_FIELD],
    });
    expect(info.fields).toHaveLength(1);
  });
});

describe('formbuilder whitelist declaration (data/website_sale_project_data.xml:3-6)', () => {
  test('names withdrawal.request and project_id', () => {
    expect(WEBSITE_SALE_PROJECT_FORMBUILDER_WHITELIST).toEqual({
      model: 'withdrawal.request',
      fields: ['project_id'],
    });
  });
});
