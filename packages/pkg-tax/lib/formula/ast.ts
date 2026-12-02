// AST of `ast.parse(text, mode="eval")`: one node type per Python `ast` class this grammar can produce,
// with Python's class names (`type`) and field names, so the validator, the rewriter and `ast.unparse`
// can follow `NodeVisitor` order. Operators are node names (`'Add'`, `'Pow'`...), visited between
// operands. Positions are not kept.

export type ExprContext = 'Load' | 'Store' | 'Del';

export type BinOperator =
  | 'Add'
  | 'Sub'
  | 'Mult'
  | 'Div'
  | 'FloorDiv'
  | 'Mod'
  | 'MatMult'
  | 'Pow'
  | 'LShift'
  | 'RShift'
  | 'BitOr'
  | 'BitXor'
  | 'BitAnd';
export type UnaryOperator = 'Invert' | 'Not' | 'UAdd' | 'USub';
export type BoolOperator = 'And' | 'Or';
export type CompareOperator =
  | 'Eq'
  | 'NotEq'
  | 'Lt'
  | 'LtE'
  | 'Gt'
  | 'GtE'
  | 'Is'
  | 'IsNot'
  | 'In'
  | 'NotIn';

/** The value of a `Constant`. A `str` keeps its Python code points (`'\ud83d\ude00'` is two of them). */
export type ConstantValue =
  | { type: 'int'; value: bigint }
  | { type: 'float'; value: number }
  | { type: 'complex'; imag: number }
  | { type: 'str'; value: string; codePoints: readonly number[] }
  | { type: 'bytes'; value: string } // one character per byte, 0-255
  | { type: 'bool'; value: boolean }
  | { type: 'none' }
  | { type: 'ellipsis' };

export interface Name {
  type: 'Name';
  id: string;
  ctx: ExprContext;
}
export interface Constant {
  type: 'Constant';
  value: ConstantValue;
  kind: 'u' | null;
}
export interface BoolOp {
  type: 'BoolOp';
  op: BoolOperator;
  values: Expr[];
}
export interface NamedExpr {
  type: 'NamedExpr';
  target: Name;
  value: Expr;
}
export interface BinOp {
  type: 'BinOp';
  left: Expr;
  op: BinOperator;
  right: Expr;
}
export interface UnaryOp {
  type: 'UnaryOp';
  op: UnaryOperator;
  operand: Expr;
}
export interface Lambda {
  type: 'Lambda';
  args: Arguments;
  body: Expr;
}
export interface IfExp {
  type: 'IfExp';
  test: Expr;
  body: Expr;
  orelse: Expr;
}
/** `keys[i]` is null for `**values[i]`. */
export interface Dict {
  type: 'Dict';
  keys: (Expr | null)[];
  values: Expr[];
}
export interface SetNode {
  type: 'Set';
  elts: Expr[];
}
export interface ListComp {
  type: 'ListComp';
  elt: Expr;
  generators: Comprehension[];
}
export interface SetComp {
  type: 'SetComp';
  elt: Expr;
  generators: Comprehension[];
}
export interface DictComp {
  type: 'DictComp';
  key: Expr;
  value: Expr;
  generators: Comprehension[];
}
export interface GeneratorExp {
  type: 'GeneratorExp';
  elt: Expr;
  generators: Comprehension[];
}
export interface Await {
  type: 'Await';
  value: Expr;
}
export interface Yield {
  type: 'Yield';
  value: Expr | null;
}
export interface YieldFrom {
  type: 'YieldFrom';
  value: Expr;
}
export interface Compare {
  type: 'Compare';
  left: Expr;
  ops: CompareOperator[];
  comparators: Expr[];
}
export interface Call {
  type: 'Call';
  func: Expr;
  args: Expr[];
  keywords: Keyword[];
}
/** `conversion` is -1, or the code of `a`, `r` or `s`. */
export interface FormattedValue {
  type: 'FormattedValue';
  value: Expr;
  conversion: number;
  format_spec: JoinedStr | null;
}
export interface JoinedStr {
  type: 'JoinedStr';
  values: (Constant | FormattedValue)[];
}
export interface Attribute {
  type: 'Attribute';
  value: Expr;
  attr: string;
  ctx: ExprContext;
}
export interface Subscript {
  type: 'Subscript';
  value: Expr;
  slice: Expr;
  ctx: ExprContext;
}
export interface Starred {
  type: 'Starred';
  value: Expr;
  ctx: ExprContext;
}
export interface ListNode {
  type: 'List';
  elts: Expr[];
  ctx: ExprContext;
}
export interface Tuple {
  type: 'Tuple';
  elts: Expr[];
  ctx: ExprContext;
}
export interface Slice {
  type: 'Slice';
  lower: Expr | null;
  upper: Expr | null;
  step: Expr | null;
}

export type Expr =
  | Name
  | Constant
  | BoolOp
  | NamedExpr
  | BinOp
  | UnaryOp
  | Lambda
  | IfExp
  | Dict
  | SetNode
  | ListComp
  | SetComp
  | DictComp
  | GeneratorExp
  | Await
  | Yield
  | YieldFrom
  | Compare
  | Call
  | FormattedValue
  | JoinedStr
  | Attribute
  | Subscript
  | Starred
  | ListNode
  | Tuple
  | Slice;

export interface Comprehension {
  type: 'comprehension';
  target: Expr;
  iter: Expr;
  ifs: Expr[];
  is_async: boolean;
}
/** `arg` is null for `**value`. */
export interface Keyword {
  type: 'keyword';
  arg: string | null;
  value: Expr;
}
export interface Arg {
  type: 'arg';
  arg: string;
}
export interface Arguments {
  type: 'arguments';
  posonlyargs: Arg[];
  args: Arg[];
  vararg: Arg | null;
  kwonlyargs: Arg[];
  kw_defaults: (Expr | null)[];
  kwarg: Arg | null;
  defaults: Expr[];
}
export interface Expression {
  type: 'Expression';
  body: Expr;
}

export type AstNode = Expr | Expression | Comprehension | Keyword | Arg | Arguments;

/** Fields of every node type in Python's `_fields` order (what `generic_visit` iterates). */
export const NODE_FIELDS: Record<AstNode['type'], readonly string[]> = {
  Expression: ['body'],
  BoolOp: ['op', 'values'],
  NamedExpr: ['target', 'value'],
  BinOp: ['left', 'op', 'right'],
  UnaryOp: ['op', 'operand'],
  Lambda: ['args', 'body'],
  IfExp: ['test', 'body', 'orelse'],
  Dict: ['keys', 'values'],
  Set: ['elts'],
  ListComp: ['elt', 'generators'],
  SetComp: ['elt', 'generators'],
  DictComp: ['key', 'value', 'generators'],
  GeneratorExp: ['elt', 'generators'],
  Await: ['value'],
  Yield: ['value'],
  YieldFrom: ['value'],
  Compare: ['left', 'ops', 'comparators'],
  Call: ['func', 'args', 'keywords'],
  FormattedValue: ['value', 'conversion', 'format_spec'],
  JoinedStr: ['values'],
  Constant: ['value', 'kind'],
  Attribute: ['value', 'attr', 'ctx'],
  Subscript: ['value', 'slice', 'ctx'],
  Starred: ['value', 'ctx'],
  Name: ['id', 'ctx'],
  List: ['elts', 'ctx'],
  Tuple: ['elts', 'ctx'],
  Slice: ['lower', 'upper', 'step'],
  comprehension: ['target', 'iter', 'ifs', 'is_async'],
  keyword: ['arg', 'value'],
  arg: ['arg'],
  arguments: ['posonlyargs', 'args', 'vararg', 'kwonlyargs', 'kw_defaults', 'kwarg', 'defaults'],
};
