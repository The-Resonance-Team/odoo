import { describe, expect, test } from 'bun:test';

import {
  buildCertifiedMembersAction,
  buildSurveyChannelsAction,
  computeCertificationUnlinkError,
} from '../index';
import type { UnlinkSurveyRef } from '../index';

// Odoo 20 sources:
//   odoo-old/addons/website_slides_survey/models/slide_channel.py:50-54
//   odoo-old/addons/website_slides/models/slide_channel.py:646-673
//   odoo-old/addons/website_slides_survey/models/survey_survey.py:28-45,51-67
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_unlink.py

describe('buildCertifiedMembersAction (slide_channel.py:50-54)', () => {
  test('one channel: certified filter, channel default, form name and help', () => {
    expect(
      buildCertifiedMembersAction({
        channels: [{ id: 7n, name: 'Course 1' }],
        baseAction: { type: 'ir.actions.act_window', res_model: 'slide.channel.partner' },
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'slide.channel.partner',
      domain: [['channel_id', 'in', [7n]]],
      sample: 1,
      help: '<p class="o_view_nocontent_smiling_face">No Attendee passed this course certification yet!</p>',
      context: { search_default_filter_certified: 1, default_channel_id: 7n },
      display_name: 'Attendees of Course 1',
    });
  });

  test('several channels: no display name and no default channel', () => {
    const action = buildCertifiedMembersAction({
      channels: [
        { id: 7n, name: 'Course 1' },
        { id: 8n, name: 'Course 2' },
      ],
    });
    expect(action.domain).toEqual([['channel_id', 'in', [7n, 8n]]]);
    expect(action.context).toEqual({ search_default_filter_certified: 1 });
    expect(action.display_name).toBeUndefined();
  });
});

describe('buildSurveyChannelsAction (survey_survey.py:51-67)', () => {
  test('one channel opens its form, with no create in the context', () => {
    expect(
      buildSurveyChannelsAction({
        channelIds: [7n],
        baseAction: { type: 'ir.actions.act_window', context: 'ignored string' },
        baseContext: { search_default_x: 1, create: true },
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      context: { search_default_x: 1, create: false },
      display_name: 'Courses',
      views: [[false, 'form']],
      res_id: 7n,
    });
  });

  test('several channels open a list filtered on their ids', () => {
    const action = buildSurveyChannelsAction({ channelIds: [7n, 8n], baseContext: {} });
    expect(action.views).toEqual([
      [false, 'list'],
      [false, 'form'],
    ]);
    expect(action.domain).toEqual([['id', 'in', [7n, 8n]]]);
    expect(action.res_id).toBeUndefined();
  });

  test('no channel still opens the list, empty', () => {
    const action = buildSurveyChannelsAction({ channelIds: [] });
    expect(action.domain).toEqual([['id', 'in', []]]);
    expect(action.views).toEqual([
      [false, 'list'],
      [false, 'form'],
    ]);
  });
});

describe('computeCertificationUnlinkError (survey_survey.py:28-45)', () => {
  function survey(values: Partial<UnlinkSurveyRef> & { title: string }): UnlinkSurveyRef {
    return { exists: true, slideTypes: [], channelNames: [], ...values };
  }

  const prefix =
    'Uh-oh! You can’t delete surveys used as a Course Certification! Otherwise, students might think diplomas just grow on trees.\nThe courses that need them are:';

  test('no certification slide allows the unlink', () => {
    expect(computeCertificationUnlinkError([])).toBeNull();
    expect(
      computeCertificationUnlinkError([
        survey({ title: 'S', slideTypes: ['quiz', null], channelNames: ['C'] }),
      ]),
    ).toBeNull();
  });

  test('a deleted survey is ignored', () => {
    expect(
      computeCertificationUnlinkError([
        survey({ title: 'S', exists: false, slideTypes: ['certification'], channelNames: ['C'] }),
      ]),
    ).toBeNull();
  });

  test('a certification survey blocks with its courses as a Python list', () => {
    expect(
      computeCertificationUnlinkError([
        survey({
          title: 'TestSurvey',
          slideTypes: ['certification'],
          channelNames: ['Course 1', 'Course 2'],
        }),
      ]),
    ).toBe(`${prefix}\n- TestSurvey (Courses - ['Course 1', 'Course 2'])`);
  });

  test('several surveys are listed in input order and one name per line', () => {
    expect(
      computeCertificationUnlinkError([
        survey({ title: 'A', slideTypes: ['certification'], channelNames: ['Course 1'] }),
        survey({ title: 'B', slideTypes: ['certification'], channelNames: [] }),
      ]),
    ).toBe(`${prefix}\n- A (Courses - ['Course 1'])\n- B (Courses - [])`);
  });

  test('a course name with an apostrophe is double quoted like Python repr', () => {
    expect(
      computeCertificationUnlinkError([
        survey({ title: 'A', slideTypes: ['certification'], channelNames: ["Bob's course"] }),
      ]),
    ).toBe(`${prefix}\n- A (Courses - ["Bob's course"])`);
  });
});
