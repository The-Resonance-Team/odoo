// Ports of Odoo 20 mail_bot _get_style_dict and its %(name)s interpolation.
import { describe, expect, test } from 'bun:test';

import { getStyleDict, ODOOBOT_STYLE, renderAnswerTemplate } from '../index';

describe('_get_style_dict (mail_bot.py:40-55)', () => {
  test('every markup fragment', () => {
    expect(getStyleDict()).toEqual({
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
    });
  });

  test('returns a fresh dict on every call', () => {
    const first = getStyleDict();
    first.new_line = 'changed';
    expect(getStyleDict().new_line).toBe('<br>');
    expect(ODOOBOT_STYLE.new_line).toBe('<br>');
  });
});

describe('answer interpolation', () => {
  test('replaces each placeholder', () => {
    expect(renderAnswerTemplate('%(bold_start)sbold%(bold_end)s')).toBe('<b>bold</b>');
  });

  test('replaces repeated placeholders', () => {
    expect(renderAnswerTemplate('%(command_start)s/%(command_end)s')).toBe(
      "<span class='o_odoobot_command'>/</span>",
    );
  });

  test('leaves text without placeholders unchanged', () => {
    expect(renderAnswerTemplate('Hmmm...')).toBe('Hmmm...');
  });

  test('throws on an unknown key, like a Python KeyError', () => {
    expect(() => renderAnswerTemplate('%(unknown)s')).toThrow('Unknown answer style key: unknown');
  });

  test('accepts an explicit style dict', () => {
    const style = { ...getStyleDict(), new_line: '<br/>' };
    expect(renderAnswerTemplate('a%(new_line)sb', style)).toBe('a<br/>b');
  });
});
