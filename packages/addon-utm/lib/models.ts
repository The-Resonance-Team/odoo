// Pure ports of the UTM model defaults, display helpers and checks.
// Sources: odoo-old/addons/utm/models/
//   utm_source.py   _generate_name                 :25-41
//                   _unlink_except_utm_source_record :43-59
//   utm_medium.py   _unlink_except_utm_medium_record :29-45
//   utm_tag.py      _default_color                 :16-22
//   utm_campaign.py field defaults                 :12-29
//   utm_stage.py    field defaults                 :15-16
// Writes, searches and the UserError raise stay in the caller.

import { protectedUtmRefs } from './mixin';

export interface SourceNameInput {
  /** The source record's content (already rendered). */
  readonly content: string;
  /** `record.create_date` (or today), an Odoo datetime or date string. */
  readonly createDate: string;
  /** `env['ir.model']._get(record._name).name`. */
  readonly modelDescription: string;
}

/**
 * `utm.source._generate_name` (utm_source.py:25-41): no content gives false,
 * newlines become spaces, content of 24 or more code points is cut to 20 plus
 * "...", and the creation date is rendered as a date. Odoo's translated
 * template is kept in English. Python counts code points, so slicing here does
 * too (a surrogate pair is one character).
 */
export function generateSourceName(input: SourceNameInput): string | false {
  if (!input.content) {
    return false;
  }
  let content = input.content.replace(/\n/g, ' ');
  const characters = [...content];
  if (characters.length >= 24) {
    content = `${characters.slice(0, 20).join('')}...`;
  }
  const createDate = input.createDate.slice(0, 10);
  return `${content} (${input.modelDescription} created on ${createDate})`;
}

export interface UtmRefRecordLike {
  readonly id: number;
  readonly name: string;
}

export interface BlockedUtmUnlink {
  readonly xmlId: string;
  readonly name: string;
  readonly message: string;
}

/**
 * `_unlink_except_utm_medium_record` (utm_medium.py:29-45) and
 * `_unlink_except_utm_source_record` (utm_source.py:43-59): a record referenced
 * by SELF_REQUIRED_UTM_REF cannot be deleted. Returns the first blocked
 * reference with Odoo's English UserError message, or null when allowed.
 * `resolveXmlId` is `env.ref(xml_id, raise_if_not_found=False)`.
 */
export function checkProtectedUtmUnlink(
  model: 'utm.medium' | 'utm.source',
  idsToUnlink: Iterable<number>,
  resolveXmlId: (xmlId: string) => UtmRefRecordLike | false,
): BlockedUtmUnlink | null {
  const ids = new Set(idsToUnlink);
  const label = model === 'utm.medium' ? 'Medium' : 'Source';
  for (const xmlId of protectedUtmRefs(model)) {
    const record = resolveXmlId(xmlId);
    if (record && ids.has(record.id)) {
      return {
        xmlId,
        name: record.name,
        message: `Oops, you can't delete the ${label} '${record.name}'.\nDoing so would be like tearing down a load-bearing wall \u2014 not the best idea.`,
      };
    }
  }
  return null;
}

/** The 1..11 color range of `randint(1, 11)` (utm_tag.py:16-17). */
export const TAG_COLOR_MIN = 1;
export const TAG_COLOR_MAX = 11;

/**
 * The pure decision of `utm.tag._default_color` (utm_tag.py:16-22): map a
 * uniform random draw in [0, 1) onto the inclusive 1..11 range. The caller
 * supplies the draw.
 */
export function tagColorFromDraw(draw: number): number {
  if (!(draw >= 0 && draw < 1)) {
    throw new RangeError('draw must be in [0, 1)');
  }
  return TAG_COLOR_MIN + Math.floor(draw * (TAG_COLOR_MAX - TAG_COLOR_MIN + 1));
}

export interface CampaignDefaults {
  readonly active: true;
  readonly userId: number;
  readonly stageId: number | false;
  readonly isAutoCampaign: false;
}

/**
 * `utm.campaign` field defaults (utm_campaign.py:12-29): active and
 * is_auto_campaign are literals, user_id is the current user and stage_id is
 * the first stage (the caller resolves the search; false when none exists).
 */
export function campaignDefaults(uid: number, firstStageId: number | false): CampaignDefaults {
  return { active: true, userId: uid, stageId: firstStageId, isAutoCampaign: false };
}

/** `utm.medium.active` default (utm_medium.py:15). */
export const UTM_MEDIUM_DEFAULTS = Object.freeze({ active: true });

/** `utm.stage.sequence` default (utm_stage.py:16). */
export const UTM_STAGE_DEFAULTS = Object.freeze({ sequence: 1 });
