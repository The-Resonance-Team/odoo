import { describe, expect, test } from 'bun:test';

import {
  computeCanWrite,
  computeDateDeadline,
  computeDateDone,
  computeDisplayName,
  computeNote,
  computePhone,
  computeResName,
  computeRoleId,
  computeSummary,
  computeUserId,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_activity.py.
//   _compute_date_done     :171-176
//   _compute_res_name      :179-184
//   _compute_phone         :194-204 (+ :206-229, :231-233)
//   _compute_can_write     :251-255
//   _compute_date_deadline :257-263
//   _compute_note          :265-268
//   _compute_summary       :270-275
//   _compute_user_id       :278-284
//   _compute_role_id       :286-290
//   _compute_display_name  :597-601

const now = new Date('2026-12-10T23:30:00Z');

describe('computeDateDone', () => {
  test('an active activity has no done date', () => {
    expect(computeDateDone({ active: true, dateDone: '2026-01-02', now })).toBeNull();
  });

  test('an archived activity without a date gets the UTC date of now', () => {
    expect(computeDateDone({ active: false, dateDone: null, now })).toBe('2026-12-10');
  });

  test('an archived activity keeps its earliest archive date', () => {
    expect(computeDateDone({ active: false, dateDone: '2026-01-02', now })).toBe('2026-01-02');
  });
});

describe('computeResName', () => {
  test('no model means no document name', () => {
    expect(computeResName({ resModel: null, resId: 5, recordDisplayName: 'x' })).toBeNull();
  });

  test('no document id means no document name', () => {
    expect(
      computeResName({ resModel: 'res.partner', resId: null, recordDisplayName: 'x' }),
    ).toBeNull();
  });

  test('a linked record uses its display name', () => {
    expect(computeResName({ resModel: 'res.partner', resId: 5, recordDisplayName: 'Alice' })).toBe(
      'Alice',
    );
  });

  test('an unresolved display name stays empty', () => {
    expect(computeResName({ resModel: 'res.partner', resId: 5 })).toBeNull();
  });
});

describe('computePhone', () => {
  const call = {
    id: 12,
    resModel: 'res.partner',
    resId: 5,
    activityCategory: 'phonecall',
  };

  test('a non-phonecall activity has no phone', () => {
    expect(computePhone({ ...call, activityCategory: 'default', recordPhone: '123' })).toBeNull();
  });

  test('an unsaved activity has no phone', () => {
    expect(computePhone({ ...call, id: null, recordPhone: '123' })).toBeNull();
  });

  test('an activity without a document has no phone', () => {
    expect(computePhone({ ...call, resModel: null, recordPhone: '123' })).toBeNull();
    expect(computePhone({ ...call, resId: null, recordPhone: '123' })).toBeNull();
  });

  test('the related record phone wins', () => {
    expect(computePhone({ ...call, recordPhone: '123', recipientPhone: '456' })).toBe('123');
  });

  test('the first recipient partner phone is the fallback', () => {
    expect(computePhone({ ...call, recordPhone: null, recipientPhone: '456' })).toBe('456');
  });

  test('no phone on the record or the partner yields none', () => {
    expect(computePhone({ ...call, recordPhone: null, recipientPhone: null })).toBeNull();
  });

  test('a cascade-deleted record yields no phone', () => {
    expect(computePhone({ ...call, recordMissing: true, recipientPhone: '456' })).toBeNull();
  });
});

describe('computeCanWrite', () => {
  test('a record in the writable subset can be written', () => {
    expect(computeCanWrite({ id: 7, writableIds: new Set([7, 9]) })).toBe(true);
  });

  test('a record outside the writable subset cannot be written', () => {
    expect(computeCanWrite({ id: 8, writableIds: new Set([7, 9]) })).toBe(false);
  });

  test('no writable records means no write', () => {
    expect(computeCanWrite({ id: 7, writableIds: new Set() })).toBe(false);
  });
});

describe('computeDateDeadline', () => {
  test('a type delay sets the deadline', () => {
    expect(
      computeDateDeadline({
        dateDeadline: '2026-12-01',
        activityTypeDelayCount: 3,
        activityTypeDeadline: '2026-12-13',
        today: '2026-12-10',
      }),
    ).toBe('2026-12-13');
  });

  test('a negative delay count is nonzero and still wins', () => {
    expect(
      computeDateDeadline({
        dateDeadline: '2026-12-01',
        activityTypeDelayCount: -1,
        activityTypeDeadline: '2026-12-09',
        today: '2026-12-10',
      }),
    ).toBe('2026-12-09');
  });

  test('without a delay an unset deadline becomes today', () => {
    expect(
      computeDateDeadline({
        dateDeadline: null,
        activityTypeDelayCount: 0,
        activityTypeDeadline: 'ignored',
        today: '2026-12-10',
      }),
    ).toBe('2026-12-10');
  });

  test('without a delay an existing deadline is kept', () => {
    expect(
      computeDateDeadline({
        dateDeadline: '2026-12-01',
        activityTypeDelayCount: 0,
        activityTypeDeadline: 'ignored',
        today: '2026-12-10',
      }),
    ).toBe('2026-12-01');
  });
});

describe('computeNote', () => {
  test('the type default note wins', () => {
    expect(computeNote({ note: 'old', defaultNote: '<p>Call</p>' })).toBe('<p>Call</p>');
  });

  test('an empty default keeps the current note', () => {
    expect(computeNote({ note: 'old', defaultNote: null })).toBe('old');
    expect(computeNote({ note: 'old', defaultNote: '' })).toBe('old');
  });

  test('an unset note stays empty without a default', () => {
    expect(computeNote({ note: null, defaultNote: null })).toBeNull();
  });
});

describe('computeSummary', () => {
  test('the type summary wins', () => {
    expect(computeSummary({ summary: 'mine', typeSummary: 'Call', typeName: 'Phone' })).toBe(
      'Call',
    );
  });

  test('the current summary is kept without a type summary', () => {
    expect(computeSummary({ summary: 'mine', typeSummary: null, typeName: 'Phone' })).toBe('mine');
  });

  test('the type name fills an empty summary', () => {
    expect(computeSummary({ summary: null, typeSummary: null, typeName: 'Phone' })).toBe('Phone');
    expect(computeSummary({ summary: '', typeSummary: '', typeName: 'Phone' })).toBe('Phone');
  });
});

describe('computeUserId', () => {
  test('a type default user is assigned', () => {
    expect(
      computeUserId({
        userId: 5,
        roleId: null,
        typeDefaultUserId: 7,
        typeDefaultRoleId: null,
        currentUserId: 1,
      }),
    ).toBe(7);
  });

  test('a type default role assigns the (empty) default user', () => {
    expect(
      computeUserId({
        userId: 5,
        roleId: 9,
        typeDefaultUserId: null,
        typeDefaultRoleId: 9,
        currentUserId: 1,
      }),
    ).toBeNull();
  });

  test('an activity with neither user nor role goes to the current user', () => {
    expect(
      computeUserId({
        userId: null,
        roleId: null,
        typeDefaultUserId: null,
        typeDefaultRoleId: null,
        currentUserId: 1,
      }),
    ).toBe(1);
  });

  test('an assigned user is kept', () => {
    expect(
      computeUserId({
        userId: 5,
        roleId: null,
        typeDefaultUserId: null,
        typeDefaultRoleId: null,
        currentUserId: 1,
      }),
    ).toBe(5);
  });

  test('a role without a user keeps the user empty', () => {
    expect(
      computeUserId({
        userId: null,
        roleId: 9,
        typeDefaultUserId: null,
        typeDefaultRoleId: null,
        currentUserId: 1,
      }),
    ).toBeNull();
  });
});

describe('computeRoleId', () => {
  test('a type default role is assigned', () => {
    expect(computeRoleId({ roleId: 4, typeDefaultUserId: null, typeDefaultRoleId: 9 })).toBe(9);
  });

  test('a type default user assigns the (empty) default role', () => {
    expect(computeRoleId({ roleId: 4, typeDefaultUserId: 7, typeDefaultRoleId: null })).toBeNull();
  });

  test('without type defaults the role is kept', () => {
    expect(computeRoleId({ roleId: 4, typeDefaultUserId: null, typeDefaultRoleId: null })).toBe(4);
    expect(
      computeRoleId({ roleId: null, typeDefaultUserId: null, typeDefaultRoleId: null }),
    ).toBeNull();
  });
});

describe('computeDisplayName', () => {
  test('the summary is the display name', () => {
    expect(computeDisplayName('Call back', 'Phone')).toBe('Call back');
  });

  test('the activity type display name fills an empty summary', () => {
    expect(computeDisplayName(null, 'Phone')).toBe('Phone');
    expect(computeDisplayName('', 'Phone')).toBe('Phone');
  });
});
