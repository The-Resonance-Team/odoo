// Dictionary and text forms of api_doc signatures: Odoo's Param.as_dict,
// Return.as_dict, Signature.as_dict and Signature.stringify.
import {
  NO_DEFAULT,
  type ParameterKind,
  type Signature,
  type SignatureParam,
  type SignatureReturn,
} from './signature';

export interface ParameterDictionary {
  name: string;
  kind?: ParameterKind;
  default?: unknown;
  annotation?: string;
  doc?: string;
}

export interface ReturnDictionary {
  annotation?: string;
  doc?: string;
}

export interface SignatureDictionary {
  signature: string;
  parameters: Record<string, Omit<ParameterDictionary, 'name'>>;
  return?: ReturnDictionary;
  api?: string[];
  raise?: Record<string, string>;
  doc?: string;
}

/** Port of Param.as_dict: omit the common kind, nulls and non-JSON defaults. */
export function paramAsDict(param: SignatureParam): ParameterDictionary {
  const dict: ParameterDictionary = { name: param.name };
  if (param.kind !== 'POSITIONAL_OR_KEYWORD') {
    dict.kind = param.kind;
  }
  if (param.annotation !== null) {
    dict.annotation = param.annotation;
  }
  if (param.doc !== null) {
    dict.doc = param.doc;
  }
  if (param.default !== NO_DEFAULT) {
    try {
      if (JSON.stringify(param.default) !== undefined) {
        dict.default = param.default;
      }
    } catch {
      // Non JSON-serializable default: dropped, like Odoo's json.dumps guard.
    }
  }
  return dict;
}

/** Port of Return.as_dict. */
export function returnAsDict(value: SignatureReturn): ReturnDictionary {
  const dict: ReturnDictionary = {};
  if (value.annotation !== null) {
    dict.annotation = value.annotation;
  }
  if (value.doc !== null) {
    dict.doc = value.doc;
  }
  return dict;
}

/** Port of Signature.as_dict. */
export function signatureAsDict(signature: Signature): SignatureDictionary {
  const dict: SignatureDictionary = {
    signature: signatureStringify(signature, { annotation: false }),
    parameters: {},
  };
  for (const param of Object.values(signature.parameters)) {
    const { name, ...rest } = paramAsDict(param);
    dict.parameters[name] = rest;
  }
  const returnDict = returnAsDict(signature.return);
  if (Object.keys(returnDict).length > 0) {
    dict.return = returnDict;
  }
  if (signature.api.length > 0) {
    dict.api = [...signature.api];
  }
  if (Object.keys(signature.raise).length > 0) {
    dict.raise = { ...signature.raise };
  }
  if (signature.doc !== null) {
    dict.doc = signature.doc;
  }
  return dict;
}

export interface StringifyOptions {
  annotation?: boolean;
  default?: boolean;
  returnAnnotation?: boolean;
}

/** Port of Signature.stringify. */
export function signatureStringify(
  signature: Signature,
  {
    annotation = true,
    default: withDefault = true,
    returnAnnotation = true,
  }: StringifyOptions = {},
): string {
  const out: string[] = ['('];
  for (const [name, param] of Object.entries(signature.parameters)) {
    out.push(name);
    const hasDefault = param.default !== NO_DEFAULT;
    if (annotation && param.annotation) {
      out.push(`: ${param.annotation}`);
      if (withDefault && hasDefault) {
        out.push(` = ${pythonRepr(param.default)}`);
      }
    } else if (withDefault && hasDefault) {
      out.push(`=${pythonRepr(param.default)}`);
    }
    out.push(', ');
  }
  if (Object.keys(signature.parameters).length > 0) {
    out.pop();
  }
  out.push(')');
  if (returnAnnotation && signature.return.annotation) {
    out.push(` -> ${signature.return.annotation}`);
  }
  return out.join('');
}

/**
 * Python's repr for the JSON-like default values Odoo signatures carry.
 * Exotic Python objects are not represented; the port's defaults are plain
 * values.
 */
export function pythonRepr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (typeof value === 'string') {
    return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  if (typeof value === 'number') {
    if (Number.isNaN(value)) {
      return 'nan';
    }
    if (value === Number.POSITIVE_INFINITY) {
      return 'inf';
    }
    if (value === Number.NEGATIVE_INFINITY) {
      return '-inf';
    }
    return String(value);
  }
  if (typeof value === 'bigint') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonRepr).join(', ')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return `{${entries.map(([key, entry]) => `${pythonRepr(key)}: ${pythonRepr(entry)}`).join(', ')}}`;
  }
  return String(value);
}
