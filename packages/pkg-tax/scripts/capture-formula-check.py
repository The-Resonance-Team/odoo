# Scope `formula-check`: the save-time check of `account_tax_python` on real Odoo 20 code.
# Per formula it records `account.tax._check_and_normalize_formula` (the strip, `normalize_formula` with the
# model field predicate, then `check_formula`), `check_formula` alone, `normalize_formula` without a
# predicate, and `formula_decoded_info` of a created tax. Used after capture-formula-common.py.
#
# The 120 corpus formulas come from the generator below, which `tests/formula-lexical-corpus.ts` repeats
# (same pools, same linear congruential generator); the vector test fails if the two differ.
from odoo import fields
from odoo.addons.account_tax_python.tools.formula_utils import check_formula, normalize_formula

GENERATOR = 'formula-check-random-v1'
CORPUS_CASES = 120

NUMBERS = [
    '1', '0', '10', '1_000', '1_0_0', '0x10', '0XfF', '0x_f', '0o7', '0b1', '0b_1', '00', '0_0', '0e0', '0.0',
    '00.5', '1e3', '1E3', '1e+3', '1e-3', '1_0e1_0', '.5', '5.', '5.e3', '1.5_5', '1__0', '1_', '_1', '01',
    '0_1', '0x', '0xg', '0b2', '0o8', '1e', '1e+', '1.e', '1.0_', '1j', '1.5J', '0x1j', '1e3j', '1e999',
    '9007199254740993', '123456789012345678901234567890', '0.1', '2.5', '100',
]
OPERATORS = [
    '+', '-', '*', '/', '%', '//', '**', '@', '<<', '>>', '|', '&', '^', '<', '<=', '>', '>=', '==', '!=', '<>',
    'and', 'or', 'in', 'not in', 'is', 'is not',
]
KEYS = [
    "'volume'", '"weight"', "r'x'", "u'y'", "'a' 'b'", "''", "'é'", "'\\x41'", "'\\u0041'", "'\\d'", "b'x'",
    "f'x'", "'''t'''", "'a\\\nb'", "'\\x4'", "'\\U00110000'", "'\\ud800'", "'abc", "'list_price'", "'factor'",
]
ATTRIBUTES = [
    'product.volume', 'product . weight', 'uom.factor', 'product.list_price', 'product.__dunders__', 'product._x',
    'uom.relative_factor', 'product.volume.x', 'ｐroduct.weight', 'foo.bar', 'product.sudo',
]
TEMPLATES = [
    '{N} {O} {N}', '{A} {O} {N}', '{N} {O} {A}', 'product[{K}]', 'uom[{K}] {O} {N}', 'min({N}, {N})',
    'max({A}, {N})', '-{N}', '+-+{N}', '- -{N}', '{N} {O} {N} {O} {N}', '({N} {O} {N}) {O} {N}',
    '{N} and {N} or {N}', '{N} < {N} < {N}', 'not {N}', 'min({N})', 'min({N}, {N},)', 'max({N}, key={N})',
    'product[{K}] {O} {N}', '{A} and {N} or {N}', '{N} if {A} else {N}', 'price_unit {O} {N}',
    'quantity * {N} + base', '({A} or {N}) and {N} or {N}', 'min(max(price_unit, {N}), base) * {N}', '{A}[{K}]',
]
LAYOUTS = [
    '\x01', ' \x01', '\x01 ', '\n\x01', '\x01\n', '\x01  # c', '( \x01 )', '(\x01\n)', '(\n\x01\n)', '\x01\\\n',
    '\\\n\x01', '\t\x01', '\f\x01', '\x01\r\n', '\x01\r', '\x01\x00', '\ufeff\x01', '\xa0\x01', '\x01\n2', '\x01;',
    '\x01;1', '[\x01]', '(\x01,)', '\x01 \\ \n', '\x01 #\n',
]
POOLS = {'N': NUMBERS, 'O': OPERATORS, 'K': KEYS, 'A': ATTRIBUTES}


class Lcg:
    def __init__(self, state):
        self.state = state

    def next(self, n):
        self.state = (self.state * 1664525 + 1013904223) & 0xFFFFFFFF
        return (self.state >> 8) % n


def fill(template, rng):
    return re.sub(r'\{([NOKA])\}', lambda m: POOLS[m.group(1)][rng.next(len(POOLS[m.group(1)]))], template)


def mutate(text, rng):
    kind = rng.next(4)
    at = rng.next(max(len(text), 1))
    if kind == 0:
        return text[:at] + text[at + 1:]
    if kind == 1:
        return text.replace('_', '__', 1) if '_' in text else text + '_'
    if kind == 2:
        return re.sub(r'[(\[]', lambda m: '[' if m.group(0) == '(' else '(', text, count=1)
    return text[:at] + ' ' + text[at:]


def lexical_corpus(seed, count):
    rng = Lcg(seed)
    seen, out = set(), []
    while len(out) < count:
        text = fill(TEMPLATES[rng.next(len(TEMPLATES))], rng)
        if rng.next(3) == 0:
            text = LAYOUTS[rng.next(len(LAYOUTS))].replace('\x01', text, 1)
        if rng.next(4) == 0:
            text = mutate(text, rng)
        if text in seen:
            continue
        seen.add(text)
        out.append(text)
    return out


# Pinned formulas: the cases of account_tax_python/tests/test_taxes_computation.py (valid and invalid formulas,
# the three normalization cases, the ast validator cases), every operator the validator must name, and the
# normalization rules of `ast.unparse`.
PINNED = [
    # test_formula
    'max(quantity * price_unit * 0.21, quantity * 4.17)',
    'product.volume * quantity * 0.35',
    'product["volume"] > 100 and 10 or 5',
    "product['volume'] > 100 and 10 or 5",
    'product.volume > 100 and 5 or None',
    '(product.volume or 5.0) and 0.0 or 10.0',
    'max(product.volume, 5.0) + 0.0 + -.0',
    '(max(product.volume, 5.0) + base * 0.05) and None',
    "min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)",
    'uom.relative_factor',
    # test_invalid_formula
    'product.product_tmpl_id', 'product.sudo()', 'tuple(1, 2, 3)', 'set(1, 2, 3)', '[1, 2, 3]', '1,', '{1, 2}',
    '{1: 2}', '(i for _ in product)', '"test"', 'product[min("volume", "price")]', 'product()', 'product[0]',
    'product[:10]', 'product["field_that_does_not_exist"]', 'product.field_that_does_not_exist', 'product.ids',
    'product._fields', 'product.env.cr', 'range(1, 10)',
    # test_ast_transformer_normalizes
    "((10_000 / product.__dunders__) * (product['shall'] - product[\"n0t\"] + ((product._pass)))) -.01",
    "-bob[eats(product . sandwich)] + +product. \\\nwith_fries_inside and product['IS_THE_WAY']",
    "(product.help_youself, product['with some']) if product[None] else product.tarte_al_djote['grault']",
    # test_ast_validator
    'product.field', 'isinstance', 'product.env', "(None for _ in ()).gi_frame.f_builtins['__import__']",
    'product,', 'min(1, 2),', '()', '{}', '[]', '{1: product}', '[product]', '(None for _ in product)',
    'product[None]', 'product[1]', 'product[:]', "not_product['field']", "product['a_callable']()",
    '(min or max)(1, 2)', 'isinstance(1, ())', 'a', '__builtins__',
    # operators and nodes the validator must name
    '1 ** 2', '1 // 2', '1 % 2', '1 @ 2', '1 << 2', '1 >> 2', '1 | 2', '1 & 2', '1 ^ 2', '~1', 'not 1', '1 == 2',
    '1 != 2', '1 in product', '1 not in product', '1 is 2', '1 is not 2', 'price_unit % quantity', '1 % x',
    'lambda: 1', 'x := 1', '(x := 1)', 'f"{1}"', "f'{product.x}'", 'b"x"', '1j', '1e3j', '...', 'min', 'max',
    'min(1, *product)', 'min(1, key=2)', 'min(key=2, x=3)', 'max()', 'product.x.y', 'product["x"].y', '(1).real',
    'price_unit if quantity else base', 'await quantity', '(yield)', 'x[1:2]', 'product[1:2]',
    # unparse and strip
    '', ' ', '  1 + 2  ', '\t1\n', '(1 + 2) * 3', '1 - (2 - 3)', '2 / (3 * 4)', 'a / b * (c - d)', '-(-1)', '--1', '+-+1',
    '- -.5', '1e999', '1e16', '1e-5', '1.5e300 * 1e10', '0x1F + 0o7 + 0b11', '1_000_000', '100.0', '.5', '5.',
    "product['it\\'s']", 'product["a\\"b"]', "product['é']", "product['\\u0041']", "product[r'\\d']", "product['a' 'b']",
    "product[u'x']", "product[ 'x' ]", 'product . volume', 'product.\nvolume', '(product.volume)', '((product)).volume',
    'min(1, 2) and max(3, 4) or 5', 'not quantity', '1 < 2 < 3', '1 if 2 else 3 if 4 else 5', '1 and 2 and 3', '1 or 2 or 3',
    '(1 or 2) and 3', '1 or (2 and 3)', 'quantity.real', 'uom.factor.x', '9007199254740993', '1__0', '0x', '01',
]


def field_ok(model, name):
    """Odoo's `is_field_serializable` (account_tax_python/models/account_tax.py:75-78), read the same way."""
    field = env[model]._fields.get(name)  # noqa: F821
    return isinstance(field, fields.Field) and not field.relational


def storable(text):
    try:
        text.encode('utf-8')
    except UnicodeEncodeError:
        return False
    return '\x00' not in text


def sort_fields(values):
    return sorted(values)


def run(index, source, formula):
    case = {'id': f'{source}_{index:03d}', 'source': source, 'formula': formula}
    # normalize_formula without a predicate, and the fields it collects.
    try:
        normalized, accessed = normalize_formula(env, formula)  # noqa: F821
        accessed_fields = {m: sort_fields(accessed[m]) for m in ('product.product', 'uom.uom')}
        case['normalize'] = {'ok': True, 'normalized': normalized, 'accessedFields': accessed_fields}
    except Exception as exc:
        case['normalize'] = {'ok': False, 'error': error_of(exc)}
    # check_formula on the text as is.
    try:
        check_formula(env, formula)  # noqa: F821
        case['checkAst'] = {'ok': True}
    except Exception as exc:
        case['checkAst'] = {'ok': False, 'error': error_of(exc)}
    # The save-time check, with the real field predicate.
    try:
        normalized, accessed = Tax._check_and_normalize_formula(formula)
        case['check'] = {'ok': True, 'normalized': normalized,
                         'productFields': sort_fields(accessed['product.product']),
                         'productUomFields': sort_fields(accessed['uom.uom'])}
    except Exception as exc:
        case['check'] = {'ok': False, 'error': error_of(exc)}
    # What a tax with this formula stores: it must agree with the call above (constraint and compute).
    if storable(formula):
        try:
            with env.cr.savepoint():  # noqa: F821
                tax = Tax.create({'name': case['id'], 'amount_type': 'code', 'type_tax_use': 'sale',
                                  'amount': 0.0, 'formula': formula})
                info = tax.formula_decoded_info
            created = {'ok': True, 'info': {'jsFormula': info['js_formula'], 'pyFormula': info['py_formula'],
                                            'productFields': sort_fields(info['product_fields']),
                                            'productUomFields': sort_fields(info['product_uom_fields'])}}
        except Exception as exc:
            created = {'ok': False, 'error': error_of(exc)}
        if created['ok'] != case['check']['ok'] or (not created['ok'] and created['error'] != case['check']['error']):
            sys.exit(f"refusing to capture: tax creation disagrees with _check_and_normalize_formula for {formula!r}")
        if created['ok']:
            info = created['info']
            if (info['pyFormula'], info['jsFormula']) != (case['check']['normalized'],) * 2 \
                    or info['productFields'] != case['check']['productFields'] \
                    or info['productUomFields'] != case['check']['productUomFields']:
                sys.exit(f'refusing to capture: decoded info disagrees for {formula!r}')
            case['check']['info'] = info
    return case


corpus = lexical_corpus(meta['seed'], CORPUS_CASES)
cases = [run(i + 1, 'pinned', f) for i, f in enumerate(PINNED)] + [run(i + 1, 'corpus', f) for i, f in enumerate(corpus)]

# The accessibility of every field the formulas read, as Odoo's predicate decides it: the TypeScript test
# answers `fieldPredicate` from this table (pkg-tax has no schema).
table = {'product.product': {}, 'uom.uom': {}}
for case in cases:
    if case['normalize']['ok']:
        for model, names in case['normalize']['accessedFields'].items():
            for name in names:
                table[model][name] = field_ok(model, name)
for case in cases:  # consistency of the table with the recorded decisions
    if case['check']['ok']:
        fields_read = [('product.product', x) for x in case['check']['productFields']] \
            + [('uom.uom', x) for x in case['check']['productUomFields']]
        if not all(table[m][n] for m, n in fields_read):
            sys.exit(f"refusing to capture: accessible fields disagree for {case['formula']!r}")
    elif case['check']['error']['code'] == 'field_not_accessible':
        name = case['check']['error']['params']['field']
        if not any(name in model_fields and not model_fields[name] for model_fields in table.values()):
            sys.exit(f"refusing to capture: rejected field not in the table for {case['formula']!r}")

write_doc('formula-check', GENERATOR, cases, {
    'call': "account.tax._check_and_normalize_formula(formula) with the model field predicate; "
            "check_formula(env, formula) and normalize_formula(env, formula) of account_tax_python/tools/formula_utils.py; "
            "formula_decoded_info of an account.tax created with amount_type='code'",
    'rng': {'name': 'lcg32', 'recurrence': 'state = (state * 1664525 + 1013904223) mod 2**32; next(n) = (state >> 8) % n',
            'corpusCases': CORPUS_CASES},
    'fieldTable': {m: dict(sorted(v.items())) for m, v in table.items()},
})
