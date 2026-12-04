// `ast.unparse` of CPython 3.12 for the expression nodes `ast.parse(mode="eval")` can produce
// (`Lib/ast.py`, class `_Unparser`). Each function gets the precedence the parent set for the node
// (`_Precedence`; the default of an unset node is TEST), which decides the parentheses.
import type { Arguments, Comprehension, Expr, Expression } from './ast';
import { BINOP, CMPOP, P, constantText, next } from './unparse-ops';
import { joinedStr } from './unparse-fstring';

const paren = (condition: boolean, text: string): string => (condition ? `(${text})` : text);

function itemsView(items: Expr[]): string {
  const parts = items.map((item) => expr(item, P.TEST));
  return items.length === 1 ? `${parts[0]},` : parts.join(', ');
}

function arguments_(node: Arguments): string {
  const parts: string[] = [];
  const all = [...node.posonlyargs, ...node.args];
  const defaults = [...Array<null>(all.length - node.defaults.length).fill(null), ...node.defaults];
  all.forEach((arg, i) => {
    let text = arg.arg;
    const value = defaults[i];
    if (value) text += `=${expr(value, P.TEST)}`;
    if (i + 1 === node.posonlyargs.length) text += ', /';
    parts.push(text);
  });
  if (node.vararg || node.kwonlyargs.length > 0)
    parts.push(`*${node.vararg ? node.vararg.arg : ''}`);
  node.kwonlyargs.forEach((arg, i) => {
    const value = node.kw_defaults[i];
    parts.push(value ? `${arg.arg}=${expr(value, P.TEST)}` : arg.arg);
  });
  if (node.kwarg) parts.push(`**${node.kwarg.arg}`);
  return parts.join(', ');
}

function generators(list: Comprehension[]): string {
  return list
    .map((gen) => {
      let out = `${gen.is_async ? ' async for ' : ' for '}${expr(gen.target, P.TUPLE)} in ${expr(gen.iter, next(P.TEST))}`;
      for (const clause of gen.ifs) out += ` if ${expr(clause, next(P.TEST))}`;
      return out;
    })
    .join('');
}

function boolOp(node: Extract<Expr, { type: 'BoolOp' }>, precedence: number): string {
  const own = node.op === 'And' ? P.AND : P.OR;
  let level: number = own;
  const values = node.values.map((value) => {
    level = next(level); // `increasing_level_traverse`: every operand is one level higher than the one before
    return expr(value, level);
  });
  return paren(precedence > own, values.join(` ${node.op === 'And' ? 'and' : 'or'} `));
}

function unary(node: Extract<Expr, { type: 'UnaryOp' }>, precedence: number): string {
  const symbol = { Invert: '~', Not: 'not', UAdd: '+', USub: '-' }[node.op];
  const own = symbol === 'not' ? P.NOT : P.FACTOR;
  const space = own === P.FACTOR ? '' : ' ';
  return paren(precedence > own, `${symbol}${space}${expr(node.operand, own)}`);
}

function binary(node: Extract<Expr, { type: 'BinOp' }>, precedence: number): string {
  const { symbol, precedence: own } = BINOP[node.op];
  const [left, right] = symbol === '**' ? [next(own), own] : [own, next(own)];
  return paren(precedence > own, `${expr(node.left, left)} ${symbol} ${expr(node.right, right)}`);
}

/** The text of `node` when the parent asked for `precedence` (`ast.unparse` of an inner node). */
export function expr(node: Expr, precedence: number): string {
  switch (node.type) {
    case 'Name':
      return node.id;
    case 'Constant':
      return constantText(node.value, node.kind);
    case 'NamedExpr':
      return paren(
        precedence > P.NAMED_EXPR,
        `${expr(node.target, P.ATOM)} := ${expr(node.value, P.ATOM)}`,
      );
    case 'Await':
      return paren(precedence > P.AWAIT, `await ${expr(node.value, P.ATOM)}`);
    case 'Yield':
      return paren(
        precedence > P.YIELD,
        node.value ? `yield ${expr(node.value, P.ATOM)}` : 'yield',
      );
    case 'YieldFrom':
      return paren(precedence > P.YIELD, `yield from ${expr(node.value, P.ATOM)}`);
    case 'IfExp': {
      const body = expr(node.body, next(P.TEST));
      const test = expr(node.test, next(P.TEST));
      return paren(precedence > P.TEST, `${body} if ${test} else ${expr(node.orelse, P.TEST)}`);
    }
    case 'Lambda': {
      const args = arguments_(node.args);
      return paren(
        precedence > P.TEST,
        `lambda${args ? ` ${args}` : ''}: ${expr(node.body, P.TEST)}`,
      );
    }
    case 'BoolOp':
      return boolOp(node, precedence);
    case 'UnaryOp':
      return unary(node, precedence);
    case 'BinOp':
      return binary(node, precedence);
    case 'Compare': {
      const rest = node.ops.map(
        (op, i) => ` ${CMPOP[op]} ${expr(node.comparators[i]!, next(P.CMP))}`,
      );
      return paren(precedence > P.CMP, `${expr(node.left, next(P.CMP))}${rest.join('')}`);
    }
    case 'Attribute': {
      const value = node.value;
      const isInt =
        value.type === 'Constant' && (value.value.type === 'int' || value.value.type === 'bool');
      return `${expr(value, P.ATOM)}${isInt ? ' ' : ''}.${node.attr}`;
    }
    case 'Call': {
      const args = [...node.args.map((arg) => expr(arg, P.TEST)), ...node.keywords.map(keyword)];
      return `${expr(node.func, P.ATOM)}(${args.join(', ')})`;
    }
    case 'Subscript': {
      const slice = node.slice;
      const inside =
        slice.type === 'Tuple' && slice.elts.length > 0
          ? itemsView(slice.elts)
          : expr(slice, P.TEST);
      return `${expr(node.value, P.ATOM)}[${inside}]`;
    }
    case 'Starred':
      return `*${expr(node.value, P.EXPR)}`;
    case 'Slice': {
      const lower = node.lower ? expr(node.lower, P.TEST) : '';
      const upper = node.upper ? expr(node.upper, P.TEST) : '';
      return `${lower}:${upper}${node.step ? `:${expr(node.step, P.TEST)}` : ''}`;
    }
    case 'Tuple':
      return paren(node.elts.length === 0 || precedence > P.TUPLE, itemsView(node.elts));
    case 'List':
      return `[${node.elts.map((e) => expr(e, P.TEST)).join(', ')}]`;
    case 'Set':
      return node.elts.length > 0
        ? `{${node.elts.map((e) => expr(e, P.TEST)).join(', ')}}`
        : '{*()}';
    case 'Dict': {
      const items = node.keys.map((key, i) =>
        key === null
          ? `**${expr(node.values[i]!, P.EXPR)}`
          : `${expr(key, P.TEST)}: ${expr(node.values[i]!, P.TEST)}`,
      );
      return `{${items.join(', ')}}`;
    }
    case 'ListComp':
      return `[${expr(node.elt, P.TEST)}${generators(node.generators)}]`;
    case 'GeneratorExp':
      return `(${expr(node.elt, P.TEST)}${generators(node.generators)})`;
    case 'SetComp':
      return `{${expr(node.elt, P.TEST)}${generators(node.generators)}}`;
    case 'DictComp':
      return `{${expr(node.key, P.TEST)}: ${expr(node.value, P.TEST)}${generators(node.generators)}}`;
    case 'JoinedStr':
      return joinedStr(node, expr);
    case 'FormattedValue':
      throw new Error('FormattedValue outside JoinedStr');
  }
}

function keyword(node: { arg: string | null; value: Expr }): string {
  return `${node.arg === null ? '**' : `${node.arg}=`}${expr(node.value, P.TEST)}`;
}

/** `ast.unparse(tree)`. */
export function unparse(tree: Expression): string {
  return expr(tree.body, P.TEST);
}
