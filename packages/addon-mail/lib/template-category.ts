// Pure ports of mail.template's template_category compute and search.
// Source: odoo-old/addons/mail/models/mail_template.py (pinned 67611077d3ee):
//   _get_non_abstract_models_domain :31-35
//   _compute_template_category     :147-169
//   _search_template_category      :171-192
// Odoo's Domain is an AST; the port returns its prefix (Polish) notation.
// ORM searches, the ir.model.data subselect and the ORM's operator rewriting
// stay in the caller.

import { isPyTruthy } from './python-value';

/**
 * An Odoo domain leaf, kept in its `(field, operator, value)` form. The field
 * is 0 only for Domain.FALSE's sentinel leaf `(0, '=', 1)`.
 */
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/**
 * `_get_non_abstract_models_domain` (mail_template.py:31-35): the model_id
 * domain excluding abstract models, given the registry's abstract names.
 */
export function nonAbstractModelsDomain(abstractModels: readonly string[]): Domain {
  return [['model', 'not in', abstractModels]];
}

export type TemplateCategory = 'base_template' | 'hidden_template' | 'custom_template';

export interface TemplateCategoryValues {
  readonly id: bigint;
  /** `active`; absent means the field default true. */
  readonly active?: boolean | null;
  readonly description?: string | null;
  /** `_get_external_ids()[id]`: every xml id, `__export__.` ones included. */
  readonly xmlIds?: readonly string[];
}

/**
 * `_compute_template_category` (mail_template.py:147-169): an inactive
 * template is hidden; an active one with a non-export xml id is base when it
 * has a description and hidden otherwise; no xml id makes it custom.
 */
export function computeTemplateCategory(
  templates: readonly TemplateCategoryValues[],
): Map<bigint, TemplateCategory> {
  const categories = new Map<bigint, TemplateCategory>();
  const remaining: TemplateCategoryValues[] = [];
  for (const template of templates) {
    const active = template.active === undefined ? true : isPyTruthy(template.active);
    if (active) {
      remaining.push(template);
    } else {
      categories.set(template.id, 'hidden_template');
    }
  }
  if (remaining.length === 0) {
    return categories;
  }
  const withXmlId = new Set(
    remaining
      .filter((template) => (template.xmlIds ?? []).some((xid) => !xid.startsWith('__export__.')))
      .map((template) => template.id),
  );
  for (const template of remaining) {
    if (withXmlId.has(template.id) && isPyTruthy(template.description)) {
      categories.set(template.id, 'base_template');
    } else if (withXmlId.has(template.id)) {
      categories.set(template.id, 'hidden_template');
    } else {
      categories.set(template.id, 'custom_template');
    }
  }
  return categories;
}

interface DomainNode {
  readonly kind: 'leaf' | 'and' | 'or';
  readonly leaf?: DomainLeaf;
  readonly children?: readonly DomainNode[];
}

function leaf(field: string, operator: string, value: unknown): DomainNode {
  return { kind: 'leaf', leaf: [field, operator, value] };
}

function and(children: readonly DomainNode[]): DomainNode {
  return { kind: 'and', children };
}

/** `DomainOr.apply`: flatten OR children, keep one child as itself. */
function or(children: readonly DomainNode[]): DomainNode {
  const flattened: DomainNode[] = [];
  for (const child of children) {
    if (child.kind === 'or') {
      flattened.push(...(child.children ?? []));
    } else {
      flattened.push(child);
    }
  }
  return flattened.length === 1 ? flattened[0] : { kind: 'or', children: flattened };
}

function serializeDomain(node: DomainNode): Domain {
  if (node.kind === 'leaf') {
    return [node.leaf as DomainLeaf];
  }
  const operator = node.kind === 'and' ? '&' : '|';
  const children = node.children ?? [];
  return [
    ...Array.from({ length: children.length - 1 }, () => operator),
    ...children.flatMap((child) => serializeDomain(child)),
  ];
}

/**
 * `_search_template_category` (mail_template.py:171-192) for the `in`
 * operator: each requested category contributes its domain, OR-ed in hidden,
 * base, custom order; no category is Odoo's Domain.FALSE `[(0, '=', 1)]`.
 * Other operators return null (the source returns NotImplemented; the ORM
 * then rewrites `=`, `!=` and `not in`).
 *
 * `templatesWithXmlIds` is the id subselect of ir.model.data rows for
 * mail.template without the `__export__` module.
 */
export function searchTemplateCategoryDomain(
  operator: string,
  value: readonly string[],
  templatesWithXmlIds: readonly bigint[],
): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  const groups: DomainNode[] = [];
  if (value.includes('hidden_template')) {
    groups.push(
      or([
        leaf('active', '=', false),
        and([leaf('description', '=', false), leaf('id', 'in', templatesWithXmlIds)]),
      ]),
    );
  }
  if (value.includes('base_template')) {
    groups.push(
      and([
        leaf('active', '=', true),
        leaf('description', '!=', false),
        leaf('id', 'in', templatesWithXmlIds),
      ]),
    );
  }
  if (value.includes('custom_template')) {
    groups.push(and([leaf('active', '=', true), leaf('id', 'not in', templatesWithXmlIds)]));
  }
  if (groups.length === 0) {
    return [[0, '=', 1]];
  }
  return serializeDomain(or(groups));
}
