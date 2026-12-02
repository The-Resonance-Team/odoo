// Cases of account_tax_python/tests/test_taxes_computation.py (`test_formula`, `test_invalid_formula`,
// `test_ast_transformer_normalizes`, `test_ast_validator`) with what Odoo 20 answers for each of them (read from
// the formula-check vectors, which are the real-Odoo evidence).

export type Expected = { code: string; node?: string; name?: string; field?: string };

/** `test_formula`: the 11 formulas of its `assert_python_taxes_computation` calls (the first one twice) and the text Odoo stores. */
export const FORMULAS: [formula: string, normalized: string][] = [
  [
    'max(quantity * price_unit * 0.21, quantity * 4.17)',
    'max(quantity * price_unit * 0.21, quantity * 4.17)',
  ],
  [
    'max(quantity * price_unit * 0.21, quantity * 4.17)',
    'max(quantity * price_unit * 0.21, quantity * 4.17)',
  ],
  ['product.volume * quantity * 0.35', "product['volume'] * quantity * 0.35"],
  ['product["volume"] > 100 and 10 or 5', "product['volume'] > 100 and 10 or 5"],
  ["product['volume'] > 100 and 10 or 5", "product['volume'] > 100 and 10 or 5"],
  ['product.volume > 100 and 5 or None', "product['volume'] > 100 and 5 or None"],
  ['(product.volume or 5.0) and 0.0 or 10.0', "(product['volume'] or 5.0) and 0.0 or 10.0"],
  ['max(product.volume, 5.0) + 0.0 + -.0', "max(product['volume'], 5.0) + 0.0 + -0.0"],
  [
    '(max(product.volume, 5.0) + base * 0.05) and None',
    "max(product['volume'], 5.0) + base * 0.05 and None",
  ],
  [
    "min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)",
    "min(max(price_unit, quantity), base) * 0.1 + (5 < product['volume'] < 10 and 1.0 or 0.0)",
  ],
  ['uom.relative_factor', "uom['relative_factor']"],
];

/** `test_invalid_formula`: every formula is rejected by the save-time check with the field table of the test. */
export const INVALID: [formula: string, expected: Expected][] = [
  ['product.product_tmpl_id', { code: 'field_not_accessible', field: 'product_tmpl_id' }],
  ['product.sudo()', { code: 'field_not_accessible', field: 'sudo' }],
  ['tuple(1, 2, 3)', { code: 'unknown_function' }],
  ['set(1, 2, 3)', { code: 'unknown_function' }],
  ['[1, 2, 3]', { code: 'invalid_node', node: 'List' }],
  ['1,', { code: 'invalid_node', node: 'Tuple' }],
  ['{1, 2}', { code: 'invalid_node', node: 'Set' }],
  ['{1: 2}', { code: 'invalid_node', node: 'Dict' }],
  ['(i for _ in product)', { code: 'invalid_node', node: 'GeneratorExp' }],
  ['"test"', { code: 'constant_type' }],
  ['product[min("volume", "price")]', { code: 'subscript_form' }],
  ['product()', { code: 'unknown_function' }],
  ['product[0]', { code: 'subscript_form' }],
  ['product[:10]', { code: 'subscript_form' }],
  [
    'product["field_that_does_not_exist"]',
    { code: 'field_not_accessible', field: 'field_that_does_not_exist' },
  ],
  [
    'product.field_that_does_not_exist',
    { code: 'field_not_accessible', field: 'field_that_does_not_exist' },
  ],
  ['product.ids', { code: 'field_not_accessible', field: 'ids' }],
  ['product._fields', { code: 'field_not_accessible', field: '_fields' }],
  ['product.env.cr', { code: 'field_not_accessible', field: 'env' }],
  ['range(1, 10)', { code: 'unknown_function' }],
];

/** `test_ast_transformer_normalizes`: normalized text and the fields read through `product` (sorted here, a set in Odoo). */
export const NORMALIZED: [formula: string, normalized: string, fields: string[]][] = [
  [
    '((10_000 / product.__dunders__) * (product[\'shall\'] - product["n0t"] + ((product._pass)))) -.01',
    "10000 / product['__dunders__'] * (product['shall'] - product['n0t'] + product['_pass']) - 0.01",
    ['__dunders__', '_pass', 'n0t', 'shall'],
  ],
  [
    "-bob[eats(product . sandwich)] + +product. \\\nwith_fries_inside and product['IS_THE_WAY']",
    "-bob[eats(product['sandwich'])] + +product['with_fries_inside'] and product['IS_THE_WAY']",
    ['IS_THE_WAY', 'sandwich', 'with_fries_inside'],
  ],
  [
    "(product.help_youself, product['with some']) if product[None] else product.tarte_al_djote['grault']",
    "(product['help_youself'], product['with some']) if product[None] else product['tarte_al_djote']['grault']",
    ['help_youself', 'tarte_al_djote', 'with some'],
  ],
];

/** `test_ast_validator`: `check_formula` on the text as is (no rewriting, no strip) rejects every one. */
export const AST_REJECTED: [formula: string, expected: Expected][] = [
  ['product.field', { code: 'invalid_node', node: 'Attribute' }],
  ['isinstance', { code: 'unknown_identifier', name: 'isinstance' }],
  ['product.env', { code: 'invalid_node', node: 'Attribute' }],
  ["(None for _ in ()).gi_frame.f_builtins['__import__']", { code: 'subscript_form' }],
  ['1,', { code: 'invalid_node', node: 'Tuple' }],
  ['product,', { code: 'invalid_node', node: 'Tuple' }],
  ['min(1, 2),', { code: 'invalid_node', node: 'Tuple' }],
  ['()', { code: 'invalid_node', node: 'Tuple' }],
  ['{}', { code: 'invalid_node', node: 'Dict' }],
  ['[]', { code: 'invalid_node', node: 'List' }],
  ['{1: product}', { code: 'invalid_node', node: 'Dict' }],
  ['{1, 2}', { code: 'invalid_node', node: 'Set' }],
  ['[product]', { code: 'invalid_node', node: 'List' }],
  ['(None for _ in product)', { code: 'invalid_node', node: 'GeneratorExp' }],
  ['product[None]', { code: 'subscript_form' }],
  ['product[1]', { code: 'subscript_form' }],
  ['product[:]', { code: 'subscript_form' }],
  ["not_product['field']", { code: 'subscript_form' }],
  ["product['a_callable']()", { code: 'unknown_function' }],
  ['product()', { code: 'unknown_function' }],
  ['(min or max)(1, 2)', { code: 'unknown_function' }],
  ['isinstance(1, ())', { code: 'unknown_function' }],
  ['a', { code: 'unknown_identifier', name: 'a' }],
  ['__builtins__', { code: 'unknown_identifier', name: '__builtins__' }],
];
