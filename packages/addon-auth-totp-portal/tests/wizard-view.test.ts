import { describe, expect, test } from 'bun:test';

import {
  TOTP_CODE_INPUT,
  TOTP_WIZARD_FIELDS,
  type ViewElementNode,
  fixupViewBody,
  fromField,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/auth_totp_portal/static/src/interactions/totp_enable.js
//   fromField     :14-66
//   fixupViewBody :81-118
// The DOM creation is not ported, so the nodes are plain objects.

function element(node: unknown): ViewElementNode {
  if (!node || typeof node !== 'object' || !('nodeType' in node) || node.nodeType !== 1) {
    throw new Error('expected an element node');
  }
  return node as ViewElementNode;
}

describe('TOTP_WIZARD_FIELDS and TOTP_CODE_INPUT', () => {
  test('the handled field names are qrcode, url, code and secret', () => {
    expect(TOTP_WIZARD_FIELDS).toEqual(['qrcode', 'url', 'code', 'secret']);
  });

  test('the code input constraints match :27-33', () => {
    expect(TOTP_CODE_INPUT).toEqual({
      name: 'code',
      className: 'form-control col-10 col-md-6',
      placeholder: '6-digit code',
      required: true,
      maxLength: 6,
      minLength: 6,
    });
  });
});

describe('fromField', () => {
  test('qrcode becomes an img with the base64 payload (:16-20)', () => {
    expect(fromField('qrcode', { qrcode: 'QUJD' })).toEqual({
      nodeType: 1,
      tagName: 'img',
      attributes: [
        { name: 'class', value: 'img img-fluid' },
        { name: 'src', value: 'data:image/png;base64,QUJD' },
      ],
      childNodes: [],
    });
  });

  test('url becomes a link whose text falls back to the url (:21-25)', () => {
    expect(fromField('url', { url: '/my/account' })).toEqual({
      nodeType: 1,
      tagName: 'a',
      attributes: [{ name: 'href', value: '/my/account' }],
      childNodes: [{ nodeType: 3, data: '/my/account' }],
    });
  });

  test('the field text attribute wins over the url', () => {
    expect(fromField('url', { url: '/my/account' }, { text: 'Open' })).toEqual({
      nodeType: 1,
      tagName: 'a',
      attributes: [{ name: 'href', value: '/my/account' }],
      childNodes: [{ nodeType: 3, data: 'Open' }],
    });
  });

  test('code becomes the constrained input (:26-34)', () => {
    expect(fromField('code', {})).toEqual({
      nodeType: 1,
      tagName: 'input',
      attributes: [
        { name: 'name', value: 'code' },
        { name: 'class', value: 'form-control col-10 col-md-6' },
        { name: 'placeholder', value: '6-digit code' },
      ],
      childNodes: [],
      properties: { required: true, maxLength: 6, minLength: 6 },
    });
  });

  test('secret becomes the copy field and button (:35-62)', () => {
    expect(fromField('secret', { secret: 'S3CR3T' })).toEqual({
      nodeType: 1,
      tagName: 'div',
      attributes: [
        {
          name: 'class',
          value: 'o_field_copy d-flex justify-content-center align-items-center',
        },
      ],
      childNodes: [
        {
          nodeType: 1,
          tagName: 'span',
          attributes: [
            { name: 'name', value: 'secret' },
            { name: 'class', value: 'o_field_copy_url' },
          ],
          childNodes: [{ nodeType: 3, data: 'S3CR3T' }],
        },
        {
          nodeType: 1,
          tagName: 'button',
          attributes: [
            {
              name: 'class',
              value: 'btn btn-sm btn-primary o_clipboard_button o_btn_char_copy py-0 px-2',
            },
          ],
          childNodes: [
            {
              nodeType: 1,
              tagName: 'span',
              attributes: [
                { name: 'class', value: 'oi' },
                { name: 'data-icon', value: 'assignment' },
              ],
              childNodes: [],
            },
            { nodeType: 3, data: ' Copy' },
          ],
        },
      ],
    });
  });

  test('the secret copy label is translatable by the caller', () => {
    const button = element(
      element(fromField('secret', { secret: 'S' }, { copyLabel: ' Copier' })).childNodes[1],
    );
    expect(button.childNodes[1]).toEqual({ nodeType: 3, data: ' Copier' });
  });

  test('any other field is displayed as text (:63-64)', () => {
    expect(fromField('login', { login: 'portal' })).toEqual({ nodeType: 3, data: 'portal' });
    expect(fromField('missing', {})).toEqual({ nodeType: 3, data: '' });
    expect(fromField('zero', { zero: 0 })).toEqual({ nodeType: 3, data: '' });
    expect(fromField('count', { count: 42 })).toEqual({ nodeType: 3, data: '42' });
  });
});

describe('fixupViewBody', () => {
  test('a field element is replaced and its children are not visited (:86-97)', () => {
    const result = fixupViewBody(
      {
        nodeType: 1,
        tagName: 'field',
        attributes: [{ name: 'name', value: 'qrcode' }],
        childNodes: [{ nodeType: 3, data: 'ignored' }],
      },
      { qrcode: 'QUJD' },
    );
    expect(result.node).toEqual({
      nodeType: 1,
      tagName: 'img',
      attributes: [
        { name: 'class', value: 'img img-fluid' },
        { name: 'src', value: 'data:image/png;base64,QUJD' },
      ],
      childNodes: [],
    });
    expect(result.node).toBe(result.qrcode);
    expect(result.code).toBeNull();
  });

  test('the code field is tracked separately', () => {
    const result = fixupViewBody(
      { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'code' }] },
      {},
    );
    expect(result.code).toEqual(result.node);
    expect(result.qrcode).toBeNull();
  });

  test('elements keep their attributes and rebuild their children (:98-109)', () => {
    const result = fixupViewBody(
      {
        nodeType: 1,
        tagName: 'sheet',
        attributes: [{ name: 'class', value: 'o_sheet' }],
        childNodes: [
          { nodeType: 3, data: 'text' },
          { nodeType: 4, data: 'cdata' },
          { nodeType: 8, data: 'comment' },
          { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'code' }] },
        ],
      },
      {},
    );
    expect(result.node).toEqual({
      nodeType: 1,
      tagName: 'sheet',
      attributes: [{ name: 'class', value: 'o_sheet' }],
      childNodes: [
        { nodeType: 3, data: 'text' },
        { nodeType: 4, data: 'cdata' },
        {
          nodeType: 1,
          tagName: 'input',
          attributes: [
            { name: 'name', value: 'code' },
            { name: 'class', value: 'form-control col-10 col-md-6' },
            { name: 'placeholder', value: '6-digit code' },
          ],
          childNodes: [],
          properties: { required: true, maxLength: 6, minLength: 6 },
        },
      ],
    });
    expect(result.code).toBe(element(result.node).childNodes[2]);
  });

  test('the last qrcode and code of a subtree wins (:103-108)', () => {
    const result = fixupViewBody(
      {
        nodeType: 1,
        tagName: 'div',
        childNodes: [
          { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'qrcode' }] },
          { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'qrcode' }] },
          { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'code' }] },
          { nodeType: 1, tagName: 'field', attributes: [{ name: 'name', value: 'code' }] },
        ],
      },
      { qrcode: 'QR' },
    );
    const children = element(result.node).childNodes;
    expect(result.qrcode).toBe(children[1]);
    expect(result.code).toBe(children[3]);
  });

  test('unknown node types are dropped (:113-114)', () => {
    expect(fixupViewBody({ nodeType: 7 }, {}).node).toBeNull();
  });
});
