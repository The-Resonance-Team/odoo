// Pure port of the Odoo 20 mail.bot style markup.
// Source: odoo-old/addons/mail_bot/models/mail_bot.py (pinned 67611077d3ee)
//   _get_style_dict :40-55
// The values are Markup fragments in Odoo; here they are plain HTML strings
// and the caller is responsible for marking them safe before posting.

/** The keys of `_get_style_dict` (:42-54), in source order. */
export const ODOOBOT_STYLE = {
  new_line: '<br>',
  bold_start: '<b>',
  bold_end: '</b>',
  command_start: "<span class='o_odoobot_command'>",
  command_end: '</span>',
  document_link_start: "<a href='https://www.odoo.com/documentation' target='_blank'>",
  document_link_end: '</a>',
  slides_link_start: "<a href='https://www.odoo.com/slides' target='_blank'>",
  slides_link_end: '</a>',
  paperclip_icon: "<i class='oi' data-icon='attach_file' aria-hidden='true'/>",
  smile_icon: "<i class='oi' data-icon='sentiment_satisfied' aria-hidden='true'/>",
  plus_icon: "<i class='oi oi-filled' data-icon='add_circle' aria-hidden='true'/>",
} as const;

export type OdoobotStyleKey = keyof typeof ODOOBOT_STYLE;

export type OdoobotStyle = Readonly<Record<OdoobotStyleKey, string>>;

/** `_get_style_dict` (:40-55): a fresh dict on every call, as in Odoo. */
export function getStyleDict(): Record<OdoobotStyleKey, string> {
  return { ...ODOOBOT_STYLE };
}

const PLACEHOLDER = /%\(([A-Za-z0-9_]+)\)s/g;

/**
 * The `%(name)s` interpolation Odoo applies with `**self._get_style_dict()`.
 * Only the `%s` conversion with a mapping key is supported, the subset the
 * addon uses; an unknown key throws like Python's KeyError.
 */
export function renderAnswerTemplate(
  template: string,
  style: OdoobotStyle = ODOOBOT_STYLE,
): string {
  return template.replace(PLACEHOLDER, (_match, key: string) => {
    if (!(key in style)) {
      throw new Error(`Unknown answer style key: ${key}`);
    }
    return style[key as OdoobotStyleKey];
  });
}
