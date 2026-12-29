// Pure ports of the TOTP wizard view fixup.
// Source: odoo-old/addons/auth_totp_portal/static/src/interactions/totp_enable.js
//   fromField     :14-66
//   fixupViewBody :81-118

/** The `<field name="...">` values `fromField` handles (:15-65). */
export const TOTP_WIZARD_FIELDS = ['qrcode', 'url', 'code', 'secret'] as const;

export type TotpWizardFieldName = (typeof TOTP_WIZARD_FIELDS)[number];

/** The code input constraints (:27-33). */
export const TOTP_CODE_INPUT = {
  name: 'code',
  className: 'form-control col-10 col-md-6',
  placeholder: '6-digit code',
  required: true,
  maxLength: 6,
  minLength: 6,
} as const;

/** One attribute of a plain element node. */
export interface ViewAttribute {
  name: string;
  value: string;
}

/** A text or CDATA node (:110-112). */
export interface ViewTextNode {
  nodeType: 3 | 4;
  data: string;
}

/** An element node, including the nodes `fromField` generates. */
export interface ViewElementNode {
  nodeType: 1;
  tagName: string;
  attributes: ViewAttribute[];
  childNodes: ViewNode[];
  /** DOM properties that are not attributes (`required`, `maxLength`, ...). */
  properties?: Record<string, string | number | boolean>;
}

export type ViewNode = ViewElementNode | ViewTextNode;

/** A plain stand-in for the DOM node `fixupViewBody` receives. */
export interface ViewNodeInput {
  nodeType: number;
  tagName?: string;
  attributes?: readonly ViewAttribute[];
  childNodes?: readonly ViewNodeInput[];
  data?: string;
}

/** The record fields the wizard template renders. */
export interface TotpWizardRecord {
  readonly [field: string]: unknown;
}

/** Caller-supplied values that come from the view or the translation. */
export interface TotpFieldOptions {
  /** The source `<field text="...">` attribute for the url case (:24). */
  text?: string | null;
  /** Translated secret copy label; the English msgid is the default (:48). */
  copyLabel?: string;
}

/** What `fixupViewBody` returns: the rebuilt node plus the tracked fields. */
export interface FixedViewBody {
  node: ViewNode | null;
  qrcode: ViewNode | null;
  code: ViewNode | null;
}

function textNode(data: string): ViewTextNode {
  return { nodeType: 3, data };
}

function elementNode(
  tagName: string,
  attributes: ViewAttribute[],
  childNodes: ViewNode[] = [],
  properties?: Record<string, string | number | boolean>,
): ViewElementNode {
  return {
    nodeType: 1,
    tagName,
    attributes,
    childNodes,
    ...(properties ? { properties } : {}),
  };
}

function getAttribute(node: ViewNodeInput, name: string): string {
  return node.attributes?.find((attribute) => attribute.name === name)?.value ?? '';
}

/**
 * `fromField` (:14-66): replaces one wizard `<field>` by a plain node
 * descriptor. DOM creation (`document.createElement`, `setAttribute`) is the
 * caller's; `_t` is replaced by the `copyLabel` option.
 */
export function fromField(
  fieldName: string,
  record: TotpWizardRecord,
  options: TotpFieldOptions = {},
): ViewNode {
  switch (fieldName) {
    case 'qrcode':
      return elementNode('img', [
        { name: 'class', value: 'img img-fluid' },
        { name: 'src', value: `data:image/png;base64,${String(record['qrcode'])}` },
      ]);
    case 'url': {
      const url = record['url'];
      return elementNode(
        'a',
        [{ name: 'href', value: String(url) }],
        [textNode(String(options.text || url))],
      );
    }
    case 'code':
      return elementNode(
        'input',
        [
          { name: 'name', value: TOTP_CODE_INPUT.name },
          { name: 'class', value: TOTP_CODE_INPUT.className },
          { name: 'placeholder', value: TOTP_CODE_INPUT.placeholder },
        ],
        [],
        {
          required: TOTP_CODE_INPUT.required,
          maxLength: TOTP_CODE_INPUT.maxLength,
          minLength: TOTP_CODE_INPUT.minLength,
        },
      );
    case 'secret':
      return elementNode(
        'div',
        [{ name: 'class', value: 'o_field_copy d-flex justify-content-center align-items-center' }],
        [
          elementNode(
            'span',
            [
              { name: 'name', value: 'secret' },
              { name: 'class', value: 'o_field_copy_url' },
            ],
            [textNode(String(record['secret']))],
          ),
          elementNode(
            'button',
            [
              {
                name: 'class',
                value: 'btn btn-sm btn-primary o_clipboard_button o_btn_char_copy py-0 px-2',
              },
            ],
            [
              elementNode('span', [
                { name: 'class', value: 'oi' },
                { name: 'data-icon', value: 'assignment' },
              ]),
              textNode(options.copyLabel ?? ' Copy'),
            ],
          ),
        ],
      );
    default:
      // Just display the field's data (:63-64). `||` keeps Odoo's false/0 -> ''.
      return textNode(String(record[fieldName] || ''));
  }
}

/**
 * `fixupViewBody` (:81-118): rebuilds the wizard view body, replacing field
 * elements by `fromField` nodes and remembering the qrcode and code ones. The
 * last qrcode/code found in a subtree wins, as in the source (:103-108).
 */
export function fixupViewBody(
  oldNode: ViewNodeInput,
  record: TotpWizardRecord,
  options: TotpFieldOptions = {},
): FixedViewBody {
  let qrcode: ViewNode | null = null;
  let code: ViewNode | null = null;
  let node: ViewNode | null = null;

  switch (oldNode.nodeType) {
    case 1: {
      if (oldNode.tagName === 'field') {
        const fieldName = getAttribute(oldNode, 'name');
        node = fromField(fieldName, record, options);
        if (fieldName === 'qrcode') {
          qrcode = node;
        } else if (fieldName === 'code') {
          code = node;
        }
        break; // no need to recurse here (:96)
      }
      const element: ViewElementNode = {
        nodeType: 1,
        tagName: oldNode.tagName ?? '',
        attributes: [],
        childNodes: [],
      };
      for (const attribute of oldNode.attributes ?? []) {
        element.attributes.push({ name: attribute.name, value: attribute.value });
      }
      for (const childNode of oldNode.childNodes ?? []) {
        const fixed = fixupViewBody(childNode, record, options);
        if (fixed.node) {
          element.childNodes.push(fixed.node);
        }
        if (fixed.qrcode) {
          qrcode = fixed.qrcode;
        }
        if (fixed.code) {
          code = fixed.code;
        }
      }
      node = element;
      break;
    }
    case 3:
    case 4:
      node = { nodeType: oldNode.nodeType, data: oldNode.data ?? '' };
      break;
    default:
      // Don't care about PI & al (:113-114): the node stays null.
      break;
  }

  return { node, qrcode, code };
}
