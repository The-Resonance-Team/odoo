import { describe, expect, test } from 'bun:test';
import {
  buildCustomContent,
  buildMailMailEmailFrom,
  nl2br,
  nl2brEnclose,
  planAttachments,
  planCustomContentWrite,
  planMailMailValues,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/controllers/form.py:250-323.
const company = { name: 'Acme', email: 'info@acme.test' };
const bytes = new Uint8Array([1, 2, 3]);

describe('mail.mail values', () => {
  test('builds the company submission sender', () => {
    expect(buildMailMailEmailFrom(company)).toBe('"Acme form submission" <info@acme.test>');
  });

  test('reply_to takes the submitted email_from', () => {
    expect(planMailMailValues({ email_from: 'john@x.test' }, company)).toEqual({
      replyTo: 'john@x.test',
      emailFrom: '"Acme form submission" <info@acme.test>',
    });
    expect(planMailMailValues({}, company).replyTo).toBeNull();
  });
});

describe('nl2br and nl2brEnclose', () => {
  test('escapes then adds trusted line breaks', () => {
    expect(nl2br('a\nb')).toBe('a<br>\nb');
    expect(nl2br('<b>\n')).toBe('&lt;b&gt;<br>\n');
    expect(nl2br(null)).toBe('');
  });

  test('encloses the converted content', () => {
    expect(nl2brEnclose('a\nb', 'p')).toBe('<p>a<br>\nb</p>');
    expect(nl2brEnclose('x')).toBe('<div>x</div>');
  });
});

describe('buildCustomContent', () => {
  test('joins the default field value, custom text and metadata', () => {
    expect(
      buildCustomContent({
        defaultFieldData: 'base',
        custom: 'c',
        meta: 'm',
        modelName: 'res.partner',
      }),
    ).toBe('base\n\nOther Information:\n___________\n\nc\n\nMetadata\n________\n\nm');
  });

  test('uses the website message title for mail.mail', () => {
    expect(buildCustomContent({ custom: 'c', modelName: 'mail.mail' })).toBe(
      'This message has been posted on your website!\n___________\n\nc\n\n',
    );
  });

  test('returns an empty string when every part is empty', () => {
    expect(buildCustomContent({ modelName: 'res.partner' })).toBe('');
  });

  test('accepts translation overrides', () => {
    expect(
      buildCustomContent({
        custom: 'c',
        modelName: 'res.partner',
        otherInformationLabel: 'Autres informations:\n___________\n\n',
      }),
    ).toBe('Autres informations:\n___________\n\nc\n\n');
  });
});

describe('planCustomContentWrite', () => {
  test('writes the configured default field', () => {
    expect(
      planCustomContentWrite({
        defaultField: { name: 'note', ttype: 'text' },
        modelName: 'res.partner',
        customContent: 'X',
        hasMessageLog: true,
      }),
    ).toEqual({ target: 'field', fieldName: 'note', value: 'X', lineBreaks: false });
  });

  test('adds line breaks for HTML fields and mail.mail', () => {
    expect(
      planCustomContentWrite({
        defaultField: { name: 'note', ttype: 'html' },
        modelName: 'res.partner',
        customContent: 'X',
        hasMessageLog: false,
      }),
    ).toEqual({ target: 'field', fieldName: 'note', value: 'X', lineBreaks: true });
    expect(
      planCustomContentWrite({
        defaultField: { name: 'note', ttype: 'text' },
        modelName: 'mail.mail',
        customContent: 'X',
        hasMessageLog: false,
      }),
    ).toEqual({ target: 'field', fieldName: 'note', value: 'X', lineBreaks: true });
  });

  test('falls back to a message log', () => {
    expect(
      planCustomContentWrite({
        modelName: 'res.partner',
        customContent: 'X\nY',
        hasMessageLog: true,
      }),
    ).toEqual({ target: 'messageLog', body: '<p>X<br>\nY</p>', messageType: 'comment' });
  });

  test('returns null without a default field or message log', () => {
    expect(
      planCustomContentWrite({
        modelName: 'res.partner',
        customContent: 'X',
        hasMessageLog: false,
      }),
    ).toBeNull();
  });
});

describe('planAttachments', () => {
  const files = [
    { fieldName: 'attachment_ids', filename: 'a.pdf', bytes, attachmentId: 10n },
    { fieldName: 'image_1920', filename: 'b.png', bytes, attachmentId: 11n },
    { fieldName: 'unknown', filename: 'c.txt', bytes, attachmentId: 12n },
  ];
  const authorizedFields = {
    attachment_ids: { type: 'many2many' },
    image_1920: { type: 'many2one' },
  };

  test('links known fields and logs orphan attachments', () => {
    const plan = planAttachments({
      files,
      authorizedFields,
      modelName: 'res.partner',
      recordId: 5n,
      hasMessageLog: true,
    });
    expect(plan.attachmentValues).toEqual([
      { name: 'a.pdf', raw: bytes, resModel: 'res.partner', resId: 5n },
      { name: 'b.png', raw: bytes, resModel: 'res.partner', resId: 5n },
      { name: 'c.txt', raw: bytes, resModel: 'res.partner', resId: 5n },
    ]);
    expect(plan.fieldWrites).toEqual([
      { fieldName: 'attachment_ids', value: [[4, 10n]] },
      { fieldName: 'image_1920', value: 11n },
    ]);
    expect(plan.orphanAttachmentIds).toEqual([12n]);
    expect(plan.messageLog).toEqual({
      attachmentIds: [[6, 0, [12n]]],
      body: '<p>Attached files: </p>',
      messageType: 'comment',
    });
    expect(plan.mailMailAttachmentCommands).toEqual([]);
  });

  test('mail.mail orphans go to attachment_ids instead of a message', () => {
    const plan = planAttachments({
      files: [{ fieldName: 'unknown', filename: 'c.txt', bytes, attachmentId: 12n }],
      authorizedFields: {},
      modelName: 'mail.mail',
      recordId: 5n,
      hasMessageLog: true,
    });
    expect(plan.messageLog).toBeNull();
    expect(plan.mailMailAttachmentCommands).toEqual([[4, 12n]]);
  });
});
