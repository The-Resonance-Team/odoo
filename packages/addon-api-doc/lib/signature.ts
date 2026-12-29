// Port of the signature reflection in Odoo 20's api_doc controller
// (controllers/api_doc.py parse_signature and the Signature/Param/Return
// dataclasses). Python's inspect and docutils are seams: callers hand in a
// plain method description and, optionally, an RST renderer.

import {
  type RstField,
  firstChildText,
  parseDocstring,
  renderRstDocument,
  renderRstFragment,
} from './rst';

export type ParameterKind =
  | 'POSITIONAL_ONLY'
  | 'POSITIONAL_OR_KEYWORD'
  | 'VAR_POSITIONAL'
  | 'KEYWORD_ONLY'
  | 'VAR_KEYWORD';

/** Stands for Python's inspect.Parameter.empty: "there is no default". */
export const NO_DEFAULT: unique symbol = Symbol('inspect._empty');

export interface MethodParameterInput {
  name: string;
  /** Defaults to POSITIONAL_OR_KEYWORD, like inspect.Parameter. */
  kind?: ParameterKind;
  /** Absent or undefined means no default; null is a default of None. */
  default?: unknown;
  annotation?: string | null;
}

export interface MethodSignatureInput {
  parameters: readonly MethodParameterInput[];
  returnAnnotation?: string | null;
  apiModel?: boolean;
  apiReadonly?: boolean;
  docstring?: string | null;
}

export interface SignatureParam {
  name: string;
  kind: ParameterKind;
  default: unknown;
  annotation: string | null;
  doc: string | null;
}

export interface SignatureReturn {
  annotation: string | null;
  doc: string | null;
}

export interface Signature {
  parameters: Record<string, SignatureParam>;
  return: SignatureReturn;
  api: string[];
  raise: Record<string, string>;
  doc: string | null;
}

export type RstFieldKind = 'param' | 'type' | 'raises' | 'returns' | 'rtype';

/** Odoo's RST_INFO_FIELDS: field marker kind to metadata role. */
export const RST_INFO_FIELDS: Readonly<Record<string, RstFieldKind>> = {
  param: 'param',
  parameter: 'param',
  arg: 'param',
  argument: 'param',
  key: 'param',
  keyword: 'param',

  type: 'type',

  raises: 'raises',
  raise: 'raises',
  except: 'raises',
  exception: 'raises',

  returns: 'returns',
  return: 'returns',

  rtype: 'rtype',
};

/** The docutils seam: HTML rendering stays with the caller. */
export interface RstRenderer {
  fragment(rst: string): string;
  document(rst: string): string;
  firstChildText(rst: string): string;
}

/** Renderer for the reStructuredText subset documented in docs/diff/api_doc.md. */
export const DEFAULT_RST_RENDERER: RstRenderer = {
  fragment: renderRstFragment,
  document: renderRstDocument,
  firstChildText,
};

/** Python's inspect.cleandoc: expand tabs, strip the common margin and blank edges. */
export function cleandoc(doc: string): string {
  const lines = doc.split('\n').map(expandTabs);
  let margin = Number.POSITIVE_INFINITY;
  for (const line of lines.slice(1)) {
    const content = line.trimStart().length;
    if (content > 0) {
      margin = Math.min(margin, line.length - content);
    }
  }
  if (lines.length > 0) {
    lines[0] = lines[0].trimStart();
  }
  if (margin < Number.POSITIVE_INFINITY) {
    for (let index = 1; index < lines.length; index += 1) {
      lines[index] = lines[index].slice(margin);
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  while (lines.length > 0 && lines[0] === '') {
    lines.shift();
  }
  return lines.join('\n');
}

function expandTabs(line: string): string {
  let out = '';
  for (const char of line) {
    if (char === '\t') {
      out += ' '.repeat(8 - (out.length % 8));
    } else {
      out += char;
    }
  }
  return out;
}

/**
 * Port of stringify_annotation. Odoo's typing-origin and class branches have
 * no TypeScript equivalent: the rewrite only ever has an annotation string.
 */
export function stringifyAnnotation(annotation: string | null | undefined): string | null {
  if (annotation === null || annotation === undefined) {
    return null;
  }
  return annotation;
}

const SELF_LIKE_RETURNS = new Set([
  'Self',
  'BaseModel',
  'Model',
  'models.BaseModel',
  'models.Model',
]);

/** Parse a plain method description into api_doc's signature dictionary shape. */
export function parseSignature(method: MethodSignatureInput): Signature {
  const parameters = stripLeadingReceiver(method.parameters);
  const signature: Signature = {
    parameters: {},
    return: {
      annotation: SELF_LIKE_RETURNS.has(method.returnAnnotation ?? '')
        ? 'list[int]'
        : stringifyAnnotation(method.returnAnnotation),
      doc: null,
    },
    api: [...(method.apiModel ? ['model'] : []), ...(method.apiReadonly ? ['readonly'] : [])],
    raise: {},
    doc: null,
  };
  for (const parameter of parameters) {
    signature.parameters[parameter.name] = {
      name: parameter.name,
      kind: parameter.kind ?? 'POSITIONAL_OR_KEYWORD',
      default: parameter.default === undefined ? NO_DEFAULT : parameter.default,
      annotation: stringifyAnnotation(parameter.annotation),
      doc: null,
    };
  }
  if (method.docstring) {
    return enhanceSignatureUsingDocstring(signature, method.docstring);
  }
  return signature;
}

/** Odoo only looks at the first parameter when stripping self/cls. */
function stripLeadingReceiver(parameters: readonly MethodParameterInput[]): MethodParameterInput[] {
  const [first, ...rest] = parameters;
  if (first && (first.name === 'self' || first.name === 'cls')) {
    return rest;
  }
  return [...parameters];
}

/**
 * Port of enhance_signature_using_docstring: extract :param:/:type:/:returns:/
 * :rtype:/:raises: fields and set the signature documentation. Returns a new
 * signature; Odoo mutates in place.
 */
export function enhanceSignatureUsingDocstring(
  signature: Signature,
  docstring: string,
  renderer: RstRenderer = DEFAULT_RST_RENDERER,
): Signature {
  const parsed = parseDocstring(cleandoc(docstring));
  const enhanced: Signature = {
    parameters: Object.fromEntries(
      Object.entries(signature.parameters).map(([name, param]) => [name, { ...param }]),
    ),
    return: { ...signature.return },
    api: [...signature.api],
    raise: { ...signature.raise },
    doc: signature.doc,
  };
  for (const field of parsed.fields) {
    applyDocstringField(enhanced, field, renderer);
  }
  enhanced.doc = renderer.document(parsed.prose);
  return enhanced;
}

function applyDocstringField(signature: Signature, field: RstField, renderer: RstRenderer): void {
  const kind = RST_INFO_FIELDS[field.kind];
  const name = field.name.trim();
  switch (kind) {
    case 'param':
      applyParamField(signature, name, field, renderer);
      break;
    case 'type': {
      const param = signature.parameters[name];
      if (param && !param.annotation) {
        param.annotation = renderer.firstChildText(field.body);
      }
      break;
    }
    case 'returns':
      if (name === '') {
        signature.return.doc = renderer.fragment(field.body);
      }
      break;
    case 'rtype':
      if (name === '' && !signature.return.annotation) {
        signature.return.annotation = renderer.firstChildText(field.body);
      }
      break;
    case 'raises':
      signature.raise[name] = renderer.fragment(field.body);
      break;
    default:
      // Odoo logs a warning for unrecognized field kinds and keeps going.
      break;
  }
}

function applyParamField(
  signature: Signature,
  name: string,
  field: RstField,
  renderer: RstRenderer,
): void {
  const split = name.lastIndexOf(' ');
  if (split !== -1) {
    const annotation = name.slice(0, split).trim();
    const param = signature.parameters[name.slice(split + 1).trim()];
    if (param) {
      if (!param.annotation) {
        param.annotation = annotation;
      }
      param.doc = renderer.fragment(field.body);
    }
    return;
  }
  const param = signature.parameters[name];
  if (param) {
    param.doc = renderer.fragment(field.body);
  }
}
