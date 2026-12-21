// Pure action builders and the survey unlink guard of website_slides_survey.
// Sources:
//   odoo-old/addons/website_slides_survey/models/slide_channel.py
//     action_redirect_to_certified_members :50-54
//   odoo-old/addons/website_slides/models/slide_channel.py
//     action_redirect_to_members           :646-673
//   odoo-old/addons/website_slides_survey/models/survey_survey.py
//     _unlink_except_linked_to_course      :28-45
//     action_survey_view_slide_channels    :51-67
// Odoo tests: odoo-old/addons/website_slides_survey/tests/test_course_certification_unlink.py
// The menu lookups, the ast.literal_eval of the stored context and the raise
// stay in the caller.

export type WindowAction = Record<string, unknown>;

export interface ActionChannel {
  readonly id: bigint;
  readonly name: string;
}

/**
 * `action_redirect_to_certified_members` (slide_channel.py:50-54) over
 * `action_redirect_to_members('certified', ...)` (website_slides
 * slide_channel.py:646-673): the attendee action is filtered on the certified
 * flag, its domain is the current channels, and the certified override
 * replaces the help text. A single channel also gets a display name and a
 * default channel in the context.
 */
export function buildCertifiedMembersAction(values: {
  readonly channels: readonly ActionChannel[];
  /** The action read from the xml id; its other keys pass through. */
  readonly baseAction?: Readonly<WindowAction>;
}): WindowAction {
  const context: Record<string, unknown> = {
    search_default_filter_certified: 1,
  };
  if (values.channels.length === 1) {
    context.default_channel_id = values.channels[0].id;
  }
  const action: WindowAction = {
    ...(values.baseAction ?? {}),
    domain: [['channel_id', 'in', values.channels.map((channel) => channel.id)]],
    sample: 1,
    help: '<p class="o_view_nocontent_smiling_face">No Attendee passed this course certification yet!</p>',
    context,
  };
  if (values.channels.length === 1) {
    action.display_name = `Attendees of ${values.channels[0].name}`;
  }
  return action;
}

/**
 * `action_survey_view_slide_channels` (survey_survey.py:51-67): the course
 * overview action opens the single channel's form or a list of all linked
 * channels, and forbids creating a channel from there because the link goes
 * through a slide. `baseContext` is the already parsed stored context.
 */
export function buildSurveyChannelsAction(values: {
  readonly channelIds: readonly bigint[];
  /** The action read from the xml id; its other keys pass through. */
  readonly baseAction?: Readonly<WindowAction>;
  /** `ast.literal_eval(action['context'] or '{}')`; the parse is the caller's. */
  readonly baseContext?: Readonly<Record<string, unknown>>;
}): WindowAction {
  const action: WindowAction = {
    ...(values.baseAction ?? {}),
    display_name: 'Courses',
  };
  if (values.channelIds.length === 1) {
    action.views = [[false, 'form']];
    action.res_id = values.channelIds[0];
  } else {
    action.views = [
      [false, 'list'],
      [false, 'form'],
    ];
    action.domain = [['id', 'in', values.channelIds]];
  }
  action.context = { ...(values.baseContext ?? {}), create: false };
  return action;
}

/**
 * Python's `repr` of a string: single quotes unless the text has a single
 * quote and no double quote, with the quote and backslash escaped.
 */
function pythonStringRepr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let escaped = '';
  for (const char of value) {
    if (char === '\\') escaped += '\\\\';
    else if (char === quote) escaped += `\\${quote}`;
    else if (char === '\n') escaped += '\\n';
    else if (char === '\r') escaped += '\\r';
    else if (char === '\t') escaped += '\\t';
    else escaped += char;
  }
  return `${quote}${escaped}${quote}`;
}

/** Python's `repr` of a list of strings, as `"%s" % mapped_names` renders it. */
function pythonStringListRepr(values: readonly string[]): string {
  return `[${values.map(pythonStringRepr).join(', ')}]`;
}

export interface UnlinkSurveyRef {
  readonly title: string;
  readonly exists: boolean;
  /** `survey.slide_ids.slide_type`, in recordset order. */
  readonly slideTypes: readonly (string | null)[];
  /** `survey.slide_channel_ids.name`, in recordset order. */
  readonly channelNames: readonly string[];
}

/**
 * `_unlink_except_linked_to_course` (survey_survey.py:28-45): a survey that
 * still exists and is used by a certification slide cannot be deleted. The
 * message lists each such survey with its course names rendered as a Python
 * list, exactly as `%s` formats the `mapped('name')` list. Returns null when
 * the unlink is allowed.
 */
export function computeCertificationUnlinkError(
  surveys: readonly UnlinkSurveyRef[],
): string | null {
  const certifications = surveys.filter(
    (survey) => survey.exists && survey.slideTypes.includes('certification'),
  );
  if (certifications.length === 0) {
    return null;
  }
  const mapping = certifications.map(
    (survey) => `- ${survey.title} (Courses - ${pythonStringListRepr(survey.channelNames)})`,
  );
  return (
    'Uh-oh! You can’t delete surveys used as a Course Certification! Otherwise, students might think diplomas just grow on trees.\n' +
    `The courses that need them are:\n${mapping.join('\n')}`
  );
}
