import { describe, expect, test } from 'bun:test';

import { channelInviteWizardAction, channelMembersAction } from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:646-673,692-719.

describe('channelMembersAction (slide_channel.py:646-673)', () => {
  test('the engaged filter sets both search defaults', () => {
    const action = channelMembersAction({ statusFilter: 'engaged', channelIds: [1n, 2n] });
    expect(action.domain).toEqual([['channel_id', 'in', [1n, 2n]]]);
    expect(action.sample).toBe(1);
    expect(action.context).toEqual({
      search_default_filter_joined: 1,
      search_default_filter_ongoing: 1,
    });
    expect(action.help).toEqual({
      headerMessage: 'No Attendees Yet!',
      bodyMessage: "From here you'll be able to monitor attendees and to track their progress.",
    });
    expect(action.displayName).toBeUndefined();
  });

  test('another filter becomes one search default', () => {
    expect(channelMembersAction({ statusFilter: 'invited', channelIds: [1n] }).context).toEqual({
      search_default_filter_invited: 1,
      default_channel_id: 1n,
    });
  });

  test('the completed filter has its own empty help', () => {
    expect(channelMembersAction({ statusFilter: 'completed', channelIds: [] }).help).toEqual({
      headerMessage: 'No Attendee has completed this course yet!',
      bodyMessage: '',
    });
  });

  test('a single channel is preselected and named', () => {
    const action = channelMembersAction({ channelIds: [3n], channelName: 'Course' });
    expect(action.displayName).toBe('Attendees of Course');
    expect(action.context).toEqual({ default_channel_id: 3n });
  });
});

describe('channelInviteWizardAction (slide_channel.py:692-719)', () => {
  test('the enroll wizard context', () => {
    expect(
      channelInviteWizardAction({
        enrollMode: true,
        templateId: null,
        channelIds: [1n],
        channelName: 'Course',
        context: { foo: 'bar' },
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      views: [[false, 'form']],
      resModel: 'slide.channel.invite',
      target: 'new',
      context: {
        foo: 'bar',
        default_channel_id: 1n,
        default_email_layout_xmlid: 'mail.mail_notification_layout',
        default_enroll_mode: true,
        default_template_id: null,
        default_use_template: false,
      },
      name: 'Enroll Attendees to Course',
    });
  });

  test('several channels leave the default empty and the name generic', () => {
    const action = channelInviteWizardAction({ channelIds: [1n, 2n], templateId: 7n });
    expect(action.context.default_channel_id).toBeNull();
    expect(action.context.default_use_template).toBe(true);
    expect(action.name).toBe('Invite Attendees to a course');
  });
});
