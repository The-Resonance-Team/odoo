// `ProductUomFieldRewriter` of `account_tax_python/tools/formula_utils.py:25-61`: rewrites `name.attr` to
// `name['attr']` and collects the fields read through `product` and `uom`.
import type { AstNode, Constant, Expr, Subscript } from './ast';
import { mapChildren } from './ast-walk';

export type FormulaModel = 'product.product' | 'uom.uom';
export const FORMULA_MODELS: readonly FormulaModel[] = ['product.product', 'uom.uom'];
const modelOf = (alias: string): FormulaModel | undefined =>
  alias === 'product' ? 'product.product' : alias === 'uom' ? 'uom.uom' : undefined;

/** Fields in the order they were first added, per model, like Odoo's `defaultdict(set)` (sorted by the caller). */
export type AccessedFields = Map<FormulaModel, Set<string>>;

export class ProductUomFieldRewriter {
  readonly accessedFields: AccessedFields = new Map();

  private add(alias: string, field: string): void {
    const model = modelOf(alias);
    if (model === undefined) return;
    const fields = this.accessedFields.get(model) ?? new Set<string>();
    this.accessedFields.set(model, fields);
    fields.add(field);
  }

  visit<T extends AstNode>(node: T): AstNode {
    if (node.type === 'Attribute') return this.visitAttribute(node);
    if (node.type === 'Subscript') return this.visitSubscript(node);
    mapChildren(node, (child) => this.visit(child));
    return node;
  }

  private visitAttribute(node: Extract<Expr, { type: 'Attribute' }>): AstNode {
    mapChildren(node, (child) => this.visit(child));
    if (node.value.type !== 'Name') return node;
    this.add(node.value.id, node.attr);
    const slice: Constant = {
      type: 'Constant',
      value: {
        type: 'str',
        value: node.attr,
        codePoints: Array.from(node.attr, (c) => c.codePointAt(0)!),
      },
      kind: null,
    };
    const rewritten: Subscript = { type: 'Subscript', value: node.value, slice, ctx: node.ctx };
    return rewritten;
  }

  private visitSubscript(node: Subscript): AstNode {
    mapChildren(node, (child) => this.visit(child));
    if (
      node.value.type === 'Name' &&
      node.slice.type === 'Constant' &&
      node.slice.value.type === 'str'
    ) {
      this.add(node.value.id, node.slice.value.value);
    }
    return node;
  }
}
