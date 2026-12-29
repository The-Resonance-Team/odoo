// Odoo 20 source: addons/pos_glory_cash/static/src/utils/glory_xml.js
// Ported as pure functions. Odoo uses DOMParser/XMLSerializer/document; the
// port uses a minimal XML tree sufficient for Glory's simple wire format.

import { GLORY_RESULT } from './constants';
import type { GloryXmlElement } from './types';

export type GloryXmlNode = {
  tagName: string;
  textContent: string;
  children: GloryXmlNode[];
  firstChild: GloryXmlNode | null;
  firstElementChild: GloryXmlNode | null;
  getAttribute(name: string): string | null;
  getElementsByTagName(name: string): GloryXmlNode[];
};

type MutableNode = {
  tagName: string;
  attributes: Record<string, string>;
  children: MutableNode[];
  text: string;
};

function toNode(raw: MutableNode): GloryXmlNode {
  const children = raw.children.map(toNode);
  const textContent = raw.text + children.map((child) => child.textContent).join('');
  const node: GloryXmlNode = {
    tagName: raw.tagName,
    textContent,
    children,
    firstChild: children[0] ?? null,
    firstElementChild: children[0] ?? null,
    getAttribute(name: string): string | null {
      return Object.prototype.hasOwnProperty.call(raw.attributes, name)
        ? raw.attributes[name]
        : null;
    },
    getElementsByTagName(name: string): GloryXmlNode[] {
      const out: GloryXmlNode[] = [];
      const walk = (n: GloryXmlNode) => {
        for (const child of n.children) {
          if (child.tagName === name) {
            out.push(child);
          }
          walk(child);
        }
      };
      walk(node);
      return out;
    },
  };
  return node;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][A-Za-z0-9_:.-]*)(?:\s*=\s*"([^"]*)")?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2] ?? '');
  }
  return attrs;
}

/**
 * Minimal XML parser for Glory's simple wire format. Returns a root node whose
 * children are the top-level elements.
 */
function parseSimpleXml(xmlString: string): GloryXmlNode {
  const root: MutableNode = { tagName: '#document', attributes: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  const tagRe = /<\/?([A-Za-z_:][A-Za-z0-9_:.-]*)([^>]*)>/g;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(xmlString)) !== null) {
    const text = xmlString.slice(lastIndex, m.index);
    if (text) {
      stack[stack.length - 1].text += decodeXmlEntities(text);
    }
    const full = m[0];
    const name = m[1];
    const attrPart = m[2] ?? '';
    const isClose = full.startsWith('</');
    const isSelfClose = full.endsWith('/>');
    if (isClose) {
      if (stack.length > 1) {
        stack.pop();
      }
    } else {
      const node: MutableNode = {
        tagName: name,
        attributes: parseAttributes(attrPart),
        children: [],
        text: '',
      };
      stack[stack.length - 1].children.push(node);
      if (!isSelfClose) {
        stack.push(node);
      }
    }
    lastIndex = tagRe.lastIndex;
  }
  const tail = xmlString.slice(lastIndex);
  if (tail) {
    stack[stack.length - 1].text += decodeXmlEntities(tail);
  }
  return toNode(root);
}

/**
 * Parse Glory XML response. Strips control characters, wraps in a root element
 * to tolerate multiple top-level elements, and returns the wrapper's children.
 */
export async function parseGloryXml(xmlBlob: { text(): Promise<string> }): Promise<GloryXmlNode[]> {
  const text = await xmlBlob.text();
  // Remove control characters from Glory response string (ctrl-D and NUL).
  const xmlString = text.replaceAll('\x04', '').replaceAll('\0', '').trim();
  const wrappedXml = `<wrapper>${xmlString}</wrapper>`;
  const wrappedResult = parseSimpleXml(wrappedXml);
  const wrapper = wrappedResult.children[0];
  return wrapper ? wrapper.children : [];
}

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replace(/"/g, '&quot;');
}

function gloryElementToXmlString(gloryElement: GloryXmlElement): string {
  if (typeof gloryElement === 'string') {
    return escapeXmlText(gloryElement);
  }
  const attrs = Object.entries(gloryElement.attributes ?? {})
    .map(([key, value]) => ` ${key}="${escapeXmlAttr(value)}"`)
    .join('');
  const children = (gloryElement.children ?? []).map(gloryElementToXmlString).join('');
  return `<${gloryElement.name}${attrs}>${children}</${gloryElement.name}>`;
}

/** Serialize a Glory XML element and append the NUL terminator. */
export function serializeGloryXml(gloryElement: GloryXmlElement): string {
  return gloryElementToXmlString(gloryElement) + '\0';
}

/** Build the standard Glory request header. */
export function makeGloryHeader(
  sequenceNumber: number | string,
  sessionId?: string | null,
): GloryXmlElement[] {
  const sequenceNumberString = sequenceNumber.toString(10).padStart(11, '0');
  const header: GloryXmlElement[] = [
    { name: 'Id', children: ['OdooPos'] },
    { name: 'SeqNo', children: [sequenceNumberString] },
  ];
  if (sessionId) {
    header.push({ name: 'SessionID', children: [sessionId] });
  }
  return header;
}

/**
 * Map a Glory XML response's `result` attribute to a status string.
 * Unknown codes become `UNKNOWN_STATUS_<code>`.
 */
export function parseGloryResult(xmlResponse: {
  getAttribute(name: string): string | null;
}): string {
  const resultCode = xmlResponse.getAttribute('result');
  const resultString = resultCode == null ? undefined : GLORY_RESULT[resultCode];
  if (!resultString) {
    return `UNKNOWN_STATUS_${resultCode}`;
  }
  return resultString;
}

/**
 * Compute the verification action required by a Glory status response.
 *
 * Returns 0 (none), 1 (notes and coins), 2 (notes), or 3 (coins).
 */
export function parseVerificationInfo(xmlResponse: {
  getElementsByTagName(name: string): Array<{ getAttribute(name: string): string | null }>;
}): 0 | 1 | 2 | 3 {
  const denominationInfos = Array.from(
    xmlResponse.getElementsByTagName('RequireVerifyDenomination'),
  );
  const collectionContainerInfos = Array.from(
    xmlResponse.getElementsByTagName('RequireVerifyCollectionContainer'),
  );
  const mixStackerInfos = Array.from(xmlResponse.getElementsByTagName('RequireVerifyMixStacker'));
  const allInfos = [...denominationInfos, ...collectionContainerInfos, ...mixStackerInfos];

  const notesRequireVerify = allInfos.some(
    (info) => info.getAttribute('devid') === '1' && info.getAttribute('val') === '1',
  );
  const coinsRequireVerify = allInfos.some(
    (info) => info.getAttribute('devid') === '2' && info.getAttribute('val') === '1',
  );

  if (notesRequireVerify && coinsRequireVerify) {
    return 1;
  }
  if (notesRequireVerify) {
    return 2;
  }
  if (coinsRequireVerify) {
    return 3;
  }
  return 0;
}
