// Helpers of the formula parser tests: a compact text form of an AST, to assert structure in one line.
import { parseFormula, type AstNode, type ConstantValue, type FormulaErrorCode } from '../formula';
import { pyBytesRepr, pyFloatRepr, pyImagRepr, pyStrRepr } from './formula-py-repr';

function showConstant(value: ConstantValue): string {
  switch (value.type) {
    case 'int':
      return value.value.toString();
    case 'float':
      return pyFloatRepr(value.value);
    case 'complex':
      return pyImagRepr(value.imag);
    case 'str':
      return pyStrRepr(value.codePoints);
    case 'bytes':
      return pyBytesRepr(value.value);
    case 'bool':
      return value.value ? 'True' : 'False';
    case 'none':
      return 'None';
    case 'ellipsis':
      return '...';
  }
}

function show(value: unknown): string {
  if (value === null) return '_';
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (typeof value === 'boolean') return value ? '1' : '0'; // Python prints is_async as 0 or 1
  if (typeof value !== 'object') return String(value);
  const node = value as AstNode;
  if (node.type === 'Constant') {
    return node.kind === 'u' ? `u${showConstant(node.value)}` : showConstant(node.value);
  }
  if (node.type === 'Name') return node.ctx === 'Load' ? node.id : `${node.id}:${node.ctx}`;
  // Object keys are in Python's `_fields` order: the parser builds every node that way.
  const fields = Object.keys(node).filter((key) => !['type', 'ctx', 'kind'].includes(key));
  const record = node as unknown as Record<string, unknown>;
  return `${node.type}(${fields.map((field) => show(record[field])).join(', ')})`;
}

/** The AST of `text` as a compact string; throws when the text is rejected. */
export function dump(text: string): string {
  const result = parseFormula(text);
  if (!result.ok) throw new Error(`rejected ${JSON.stringify(text)}: ${result.error.code}`);
  return show(result.ast.body);
}

/** The error code of a rejected text, or null when it is accepted. */
export function rejection(text: string): FormulaErrorCode | null {
  const result = parseFormula(text);
  return result.ok ? null : result.error.code;
}

export const accepts = (text: string): boolean => parseFormula(text).ok;
