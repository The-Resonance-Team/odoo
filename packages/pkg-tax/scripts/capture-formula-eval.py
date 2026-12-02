# Scope `formula-eval`: `amount_type = 'code'` taxes (`account_tax_python`) evaluated by real Odoo 20 through the
# body of `account.tax.compute_all` (account/models/account_tax.py:4872-4989), with the product and the unit of
# measure of the line, mixed with percent, division and fixed taxes. Used after capture-formula-common.py.
#
# `compute_all` has no unit-of-measure argument, so every case runs the body of `compute_all` with
# `product_uom_id` added (`odoo_compute`); when there is no unit, the real `compute_all` runs too and the capture
# stops if the two answers differ. Odoo's exceptions are recorded as `{ok: false, error: {code}}`; an exception
# that has no code in `eval_error_of` stops the capture.
import random

from odoo.fields import Command

GENERATOR = 'formula-eval-random-v1'
INC, EXC = 'tax_included', 'tax_excluded'
INTEGER_LIKE = ('integer', 'float', 'monetary')

rng = random.Random(meta['seed'])  # noqa: F821
company = env.company  # noqa: F821
UNIT = env.ref('uom.product_uom_unit')  # noqa: F821


def find_currency(name, rounding):
    currency = env['res.currency'].with_context(active_test=False).search([('name', '=', name)])  # noqa: F821
    if len(currency) != 1 or currency.rounding != rounding:
        sys.exit(f'refusing to capture: currency {name} is not as expected (rounding {currency.rounding})')
    return currency


CURRENCIES = {'USD': find_currency('USD', 0.01), 'JPY': find_currency('JPY', 1.0), 'KWD': find_currency('KWD', 0.001)}


def enc(value):
    """JSON cannot carry nan, inf and -0.0: they are strings, compared with Object.is on the other side."""
    if isinstance(value, float):
        if value != value:
            return 'nan'
        if value in (float('inf'), float('-inf')):
            return 'inf' if value > 0 else '-inf'
        if value == 0.0 and str(value).startswith('-'):
            return '-0.0'
    return value


def eval_error_of(exc):
    if isinstance(exc, ValidationError):
        return error_of(exc)['code']
    if isinstance(exc, TypeError):
        return 'type_error'
    if isinstance(exc, OverflowError):
        return 'overflow_error'
    if isinstance(exc, ValueError):
        return 'value_error'  # `float_round` of nan (ValueError)
    if isinstance(exc, KeyError) and exc.args == ('tax_amount',):
        return 'key_error'  # a tax of the batch gave None: `taxes_data[other_tax.id]['tax_amount']`
    if isinstance(exc, KeyError) and exc.args and exc.args[0] not in INTEGER_LIKE and isinstance(exc.args[0], str) \
            and exc.args[0] in ('boolean', 'char', 'text', 'many2one', 'one2many', 'many2many', 'selection', 'date',
                                'datetime', 'html', 'binary', 'json', 'reference', 'properties'):
        return 'unsupported_field_type'  # `default_value_map[field.type]` of the product or unit values
    sys.exit(f'refusing to capture: unmapped exception {type(exc).__name__}: {exc}')


# --- the formulas ------------------------------------------------------------------------------------------

PINNED_FORMULAS = [
    # account_tax_python/tests/test_taxes_computation.py `test_formula`, each with the values of the test.
    ('max(quantity * price_unit * 0.21, quantity * 4.17)', None, None),
    ('max(quantity * price_unit * 0.21, quantity * 4.17)', None, None),
    ('product.volume * quantity * 0.35', {'volume': 100.0}, None),
    ('product["volume"] > 100 and 10 or 5', {'volume': 105.0}, None),
    ("product['volume'] > 100 and 10 or 5", {'volume': 50.0}, None),
    ('product.volume > 100 and 5 or None', {'volume': 50.0}, None),
    ('(product.volume or 5.0) and 0.0 or 10.0', {'volume': 0.0}, None),
    ('max(product.volume, 5.0) + 0.0 + -.0', {'volume': 0.0}, None),
    ('(max(product.volume, 5.0) + base * 0.05) and None', {'volume': 0.0}, None),
    ("min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)", {'volume': 7.0}, None),
    ('uom.relative_factor', None, {'relative_factor': 42.0}),
    # None, bool and int results.
    ('None', None, None), ('0', None, None), ('1', None, None), ('True', None, None), ('False', None, None),
    ('1 - 1', None, None), ('5 and 0', None, None), ('0 or 0.0', None, None), ('2 > 1', None, None), ('2 < 1', None, None),
    ('3 * 4', None, None), ('7 / 2', None, None), ('10 / 4 * 2', None, None), ('-0', None, None), ('-0.0', None, None),
    ('0 * -1.0', None, None), ('0.0 * -1', None, None), ('123456789012345678901234567890', None, None),
    ('9007199254740993', None, None), ('9007199254740993 + 0.5', None, None), ('product.color', {'color': 7}, None),
    ('product.color * 2', {'color': 3}, None), ('product.color', None, None), ('product.color / 4', {'color': 9}, None),
    ('product["sequence"] - 1', {'sequence': 1}, None), ('product.color or 5', {'color': 0}, None),
    # zero division gives 0.0, also inside min/max and in branches that run.
    ('1 / 0', None, None), ('0 / 0', None, None), ('base / (quantity - quantity)', None, None), ('min(1, 1 / 0)', None, None),
    ('1 or 1 / 0', None, None), ('0 and 1 / 0', None, None), ('1 < 2 < 3 and 1 / 0', None, None), ('5 < 3 < 1 / 0', None, None),
    ('price_unit / 0.0', None, None), ('price_unit / -0.0', None, None), ('product.weight / product.volume', {'weight': 3.0}, None),
    # errors: None arithmetic, dict results, min/max arity, int too large, unsupported field types.
    ('None + 1', None, None), ('-None', None, None), ('None < 1', None, None), ('min(None, None)', None, None),
    ('product', {'volume': 1.0}, None), ('uom', None, {'relative_factor': 2.0}), ('product or 5', None, None),
    ('product or 5', {'volume': 1.0}, None), ('uom or 5', None, None), ('min(product, 1)', {'volume': 1.0}, None),
    ('max()', None, None), ('min(5)', None, None), ('1' + '0' * 400, None, None), ('1' + '0' * 400 + ' * 0.5', None, None),
    ('1' + '0' * 400 + ' / 3', None, None), ('product.sale_ok', {'sale_ok': True}, None), ('product.barcode', None, None),
    ('1e999', None, None), ('1e999 - 1e999', None, None), ('-1e999', None, None), ('0.0 * 1e999', None, None),
    ('max(1, 1.0)', None, None), ('min(True, 1)', None, None), ('+True', None, None), ('True + True', None, None),
    ('uom.factor * uom.relative_factor', None, {'relative_factor': 3.5}), ('uom.relative_factor * product.volume', {'volume': 2.5}, {'relative_factor': -2.0}),
]

NAMES = ['price_unit', 'quantity', 'base']
FLOAT_FIELDS = ["product['volume']", 'product.weight', 'product["list_price"]', 'product.standard_price', 'uom.relative_factor', "uom['factor']"]
INT_FIELDS = ['product.color', "product['sequence']"]
LITERALS = ['0', '1', '2', '3', '10', '100', '0.0', '0.5', '0.1', '0.21', '1.5', '2.5', '.07', '1e3', '1e-3', '-.0', '7',
            '123456789012345678', '9007199254740993', '1e308']
OPS = ['+', '-', '*', '/']
TEMPLATES = [
    '{V}', '{V} {O} {V}', '({V} {O} {V}) {O} {V}', '{V} {O} {V} {O} {V}', 'min({V}, {V})', 'max({V}, {V}, {V})',
    '{N} * {L}', 'base * {L}', 'quantity * {V} * {L}', '{V} > {V} and {V} or {V}', '{V} > {V} and {V} or None',
    '{V} and None', 'None or {V}', '{V} < {V} < {V}', '-{V}', '+{V} {O} {V}', 'min(max({V}, {V}), {V}) * {L}',
    '({V} or {L}) and {V} or {V}', '{V} or {V}', '{V} and {V}', '{V} <= {V}', 'not {V}', '{V} / {V}', '{L} / {V}',
]


def formula_text():
    def pick(match):
        key = match.group(1)
        pool = {'N': NAMES, 'L': LITERALS, 'O': OPS, 'V': NAMES + FLOAT_FIELDS + INT_FIELDS + LITERALS + LITERALS}[key]
        return rng.choice(pool)
    while True:
        text = re.sub(r'\{([NLOV])\}', pick, rng.choice(TEMPLATES))
        try:
            Tax._check_and_normalize_formula(text)  # noqa: F821
            return text
        except ValidationError:
            continue


PRODUCT_FIELDS = ['volume', 'weight', 'list_price', 'standard_price', 'color', 'sequence']
UOM_FIELDS = ['relative_factor']
FLOAT_VALUES = [0.0, 1.0, 2.5, 7.0, 50.0, 100.0, 105.0, 0.1, 0.3333, 12.345, -4.5, 1234.5678, 0.001]
INT_VALUES = [0, 1, 2, 3, 7, 10, 100, -3, 2147483647]
UOM_VALUES = [1.0, 2.0, 0.5, 12.0, 42.0, 3.5, -2.0, 1000.0, 0.001]


def gen_product():
    if rng.random() < 0.3:
        return None
    values = {}
    for name in PRODUCT_FIELDS:
        if rng.random() < 0.6:
            values[name] = rng.choice(INT_VALUES if name in ('color', 'sequence') else FLOAT_VALUES)
    return values


def gen_uom():
    if rng.random() < 0.6:
        return None
    return {'relative_factor': rng.choice(UOM_VALUES)} if rng.random() < 0.8 else {}


# --- taxes and the computation -----------------------------------------------------------------------------

PERCENTS = [0.0, 5.0, 6.0, 7.0, 10.0, 19.0, 21.0, -5.0, 0.1, 8.25, 100.0]
DIVISIONS = [5.0, 10.0, 20.0, 25.0, 50.0]
FIXEDS = [0.0, 0.05, 1.0, 2.5, 10.0, -3.0]
REVERSE_LINES = [('base', 100.0), ('tax', 100.0), ('tax', -100.0)]


def spec_of(kind, sequence, override, affected, include_base, formula=None, amount=0.0, reverse=False):
    return {'amountType': kind, 'amount': amount, 'formula': formula, 'sequence': sequence, 'priceIncludeOverride': override,
            'isBaseAffected': affected, 'includeBaseAmount': include_base, 'reverse': reverse}


def gen_spec(kind=None):
    kind = kind or rng.choice(['code', 'code', 'code', 'percent', 'percent', 'division', 'fixed'])
    amount = {'percent': PERCENTS, 'division': DIVISIONS, 'fixed': FIXEDS}.get(kind)
    return spec_of(kind, rng.choice([1, 1, 2, 3, 5]), rng.choice([None, None, INC, EXC]), rng.choice([True, True, False]),
                   rng.random() < 0.3, formula_text() if kind == 'code' else None, rng.choice(amount) if amount else 0.0,
                   kind == 'code' and rng.random() < 0.1)


def create_taxes(name, specs, company_price_include):
    company.account_price_include = company_price_include
    created = []
    for i, spec in enumerate(specs):
        values = {
            'name': f'{name}-tax{i + 1}', 'amount_type': spec['amountType'], 'type_tax_use': 'sale',
            'sequence': spec['sequence'], 'include_base_amount': spec['includeBaseAmount'], 'amount': spec['amount'],
            'price_include_override': spec['priceIncludeOverride'] or False, 'is_base_affected': spec['isBaseAffected'],
        }
        if spec['formula'] is not None:
            values['formula'] = spec['formula']
        if spec['reverse']:
            for document_type in ('invoice', 'refund'):
                values[f'{document_type}_repartition_line_ids'] = [
                    Command.create({'document_type': document_type, 'repartition_type': kind, 'factor_percent': percent})
                    for kind, percent in REVERSE_LINES]
        created.append(Tax.create(values))
    env.flush_all()  # noqa: F821
    env.invalidate_all()  # noqa: F821
    return [Tax.browse(tax.id) for tax in created]


def field_entry(record, name, model):
    """The type and stored value of a field as the formula sees it (`value or default` happens in the formula pass)."""
    field = env[model]._fields[name]  # noqa: F821
    value = record[name] if record else None
    if value is False and field.type != 'boolean':
        value = None
    return {'type': field.type, 'value': enc(value)}


def odoo_compute(taxes, price_unit, currency, quantity, product, uom, document_tax_mode, special_mode):
    """The body of `compute_all` with `product_uom_id`; the real `compute_all` is run alongside when there is no unit."""
    ctx = {}
    if special_mode:
        ctx['force_price_include'] = special_mode == 'total_included'
    taxes = taxes.with_context(**ctx)
    comp = taxes[0].company_id._accessible_branches()[:1] or taxes[0].company_id
    base_line = Tax._prepare_base_line_for_taxes_computation(  # noqa: F821
        None, partner_id=None, currency_id=currency, product_id=product, product_uom_id=uom, tax_ids=taxes,
        price_unit=price_unit, quantity=quantity, is_refund=False, special_mode=special_mode or False,
        document_tax_mode=document_tax_mode)
    taxes._add_tax_details_in_base_line(base_line, comp, rounding_method=None)
    taxes.with_context(compute_all_use_raw_base_lines=True)._add_accounting_data_to_base_line_tax_details(
        base_line, comp, include_caba_tags=False)
    details = base_line['tax_details']
    total_void = total_excluded = details['raw_total_excluded_currency']
    total_included = details['raw_total_included_currency']
    entries = []
    for tax_data in details['taxes_data']:
        tax = tax_data['tax']
        for rep_data in tax_data['tax_reps_data']:
            rep_line = rep_data['tax_rep']
            entries.append({'id': tax.id, 'amount': rep_data['tax_amount_currency'], 'base': tax_data['raw_base_amount_currency'],
                            'price_include': tax._is_price_included(base_line['document_tax_mode']),
                            'is_reverse_charge': tax_data['is_reverse_charge'], 'tax_repartition_line_id': rep_line.id})
            if not rep_line.account_id:
                total_void += rep_data['tax_amount_currency']
    result = {'total_excluded': currency.round(total_excluded), 'total_included': currency.round(total_included),
              'total_void': total_void, 'taxes': entries}
    if uom is None:
        real = taxes.compute_all(price_unit, currency=currency, quantity=quantity, product=product,
                                 document_tax_mode=document_tax_mode)
        same = all(repr(real[k]) == repr(result[k]) for k in ('total_excluded', 'total_included', 'total_void')) and \
            len(real['taxes']) == len(entries) and all(
                repr((t['id'], t['amount'], t['base'], t['price_include'], t['is_reverse_charge'], t['tax_repartition_line_id']))
                == repr((e['id'], e['amount'], e['base'], e['price_include'], e['is_reverse_charge'], e['tax_repartition_line_id']))
                for t, e in zip(real['taxes'], entries))
        if not same:
            sys.exit('refusing to capture: the body of compute_all differs from compute_all')
    return result


def run_case(name, source, specs, price_unit, quantity, currency_name='USD', rounding_method='round_per_line',
             company_price_include=EXC, document_tax_mode=None, special_mode=False, product_values=None, uom_values=None):
    currency = CURRENCIES[currency_name]
    company.tax_calculation_rounding_method = rounding_method
    created = create_taxes(name, specs, company_price_include)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    lines = sum((tax.invoice_repartition_line_ids + tax.refund_repartition_line_ids for tax in created),
                env['account.tax.repartition.line'])  # noqa: F821
    line_local = {line_id: i + 1 for i, line_id in enumerate(sorted(lines.ids))}
    order = list(range(len(created)))
    rng.shuffle(order)
    passed = [created[i] for i in order]
    product = env['product.product'].create({'name': f'{name}-product', **product_values}) if product_values is not None else None  # noqa: F821
    uom = env['uom.uom'].create({'name': f'{name}-uom', 'relative_uom_id': UNIT.id, **uom_values}) if uom_values is not None else None  # noqa: F821

    inputs, product_fields, uom_fields = [], set(), set()
    for tax in passed:
        entry = {
            'id': local[tax.id], 'sequence': tax.sequence, 'amount': tax.amount, 'amountType': tax.amount_type,
            'priceIncludeOverride': tax.price_include_override or None, 'priceIncludeField': bool(tax.price_include),
            'includeBaseAmount': bool(tax.include_base_amount), 'isBaseAffected': bool(tax.is_base_affected),
            'repartitionLines': [{'id': line_local[line.id], 'factorPercent': line.factor_percent,
                                  'repartitionType': line.repartition_type, 'documentType': line.document_type,
                                  'sequence': line.sequence}
                                 for line in tax.invoice_repartition_line_ids + tax.refund_repartition_line_ids],
        }
        if tax.amount_type == 'code':
            info = tax.formula_decoded_info
            entry['formula'] = tax.formula
            entry['formulaDecodedInfo'] = {'jsFormula': info['js_formula'], 'pyFormula': info['py_formula'],
                                           'productFields': sorted(info['product_fields']),
                                           'productUomFields': sorted(info['product_uom_fields'])}
            product_fields.update(info['product_fields'])
            uom_fields.update(info['product_uom_fields'])
        inputs.append(entry)

    taxes = Tax.browse([tax.id for tax in passed])  # noqa: F821
    try:
        result = odoo_compute(taxes, price_unit, currency, quantity, product, uom, document_tax_mode, special_mode)
        output = {'ok': True, 'totalExcluded': enc(result['total_excluded']), 'totalIncluded': enc(result['total_included']),
                  'totalVoid': enc(result['total_void']),
                  'taxes': [{'id': local[t['id']], 'amount': enc(t['amount']), 'base': enc(t['base']),
                             'priceInclude': t['price_include'], 'isReverseCharge': t['is_reverse_charge'],
                             'taxRepartitionLineId': line_local[t['tax_repartition_line_id']]} for t in result['taxes']]}
    except Exception as exc:
        output = {'ok': False, 'error': {'code': eval_error_of(exc)}}
    return {
        'id': name, 'source': source,
        'input': {
            'taxes': inputs,
            'baseLine': {'priceUnit': enc(price_unit), 'quantity': enc(quantity)},
            'currency': {'name': currency.name, 'rounding': currency.rounding},
            'roundingMethod': rounding_method, 'companyPriceInclude': company_price_include,
            'documentTaxMode': document_tax_mode, 'specialMode': special_mode,
            'product': {name_: field_entry(product, name_, 'product.product') for name_ in sorted(product_fields)},
            'productUom': {name_: field_entry(uom, name_, 'uom.uom') for name_ in sorted(uom_fields)},
        },
        'output': output,
    }


# --- pinned and random cases ---------------------------------------------------------------------------------

PRICES = [130.0, 100.0, 20.0, 121.0, 0.0, -100.0, 12.345, 1234.5, 0.07, -0.0]
QUANTITIES = [1.0, 1.0, 2.0, 3.0, 0.5, 0.0, -2.0, 7.0]

cases = []
for n, (formula, product_values, uom_values) in enumerate(PINNED_FORMULAS):
    # Each pinned formula alone, round_per_line, excluded; every third also with the other mode, a price-included
    # override, an extra percent tax after it, and a reverse-charge repartition.
    mode = n % 6
    code = spec_of('code', 1, INC if mode == 1 else None, True, mode == 2, formula, reverse=mode == 3)
    specs = [code, spec_of('percent', 2, None, True, False, amount=10.0)] if mode in (2, 4) else [code]
    cases.append(run_case(f'formula-eval-{n:03d}', 'pinned', specs, rng.choice(PRICES), rng.choice(QUANTITIES),
                          rounding_method='round_globally' if mode in (3, 5) else 'round_per_line',
                          company_price_include=INC if mode == 5 else EXC, product_values=product_values,
                          uom_values=uom_values))

# Reverse charge of an int zero: `-0` of an int is `0`, `-0.0` of a float is `-0.0`, per rounding method.
for formula in ['0', '1 - 1', 'False', '5 and 0', '0.0', '-0.0', '0 * 5', 'quantity * 0']:
    for method in ('round_globally', 'round_per_line'):
        n = len(cases)
        cases.append(run_case(f'formula-eval-{n:03d}', 'pinned', [spec_of('code', 1, None, True, False, formula, reverse=True)],
                              100.0, 2.0, rounding_method=method))

while len(cases) < meta['cases']:  # noqa: F821
    n = len(cases)
    specs = [gen_spec('code')] + [gen_spec() for _ in range(rng.choice([0, 1, 1, 2]))]
    cases.append(run_case(
        f'formula-eval-{n:03d}', 'random', specs, rng.choice(PRICES) if rng.random() < 0.5 else round(rng.uniform(-50, 5000), 2),
        rng.choice(QUANTITIES), currency_name=rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),
        rounding_method=rng.choice(['round_per_line', 'round_globally']), company_price_include=rng.choice([INC, EXC]),
        document_tax_mode=rng.choice([None, None, INC, EXC]), special_mode=rng.choice([False, False, 'total_excluded', 'total_included']),
        product_values=gen_product(), uom_values=gen_uom()))

# Follow-up cases of the #72 review, appended after the random ones so that no earlier case changes (the random
# stream is only consumed here after it was last used): the defaults of a missing product (`product and
# product[field] or default`: the int 0 of an integer field, the float 0.0 of a float or monetary one) and
# `min`/`max` of one dict (Python iterates the keys: the smallest or largest field name, or `ValueError` when the
# dict is empty).
FOLLOW_UP_FORMULAS = [
    ('product.color', None, None), ('product.color + 1', None, None), ('product.color * 2.5', None, None),
    ('product.sequence - 1', None, None), ('product.color / 4', None, None), ('product.color and 5', None, None),
    ('product.color or 7', None, None), ('product.color or product.volume', None, None),
    ('product.volume', None, None), ('product.volume and 5', None, None), ('product.volume or 7', None, None),
    ('product.color + product.volume', None, None), ('max(product.color, 1)', None, None),
    ('max(product.color, product.volume)', None, None), ('min(product.color, -1.5)', None, None),
    ('uom.relative_factor', None, None), ('uom.relative_factor + 1', None, None), ('uom.factor * 2', None, None),
    ('uom.relative_factor and 5', None, None), ('product.color * uom.relative_factor', None, None),
    ('product.color', {'color': 0}, None), ('product.volume and 5', {'volume': 0.0}, None),
    ('min(product)', None, None), ('max(product) or 7', None, None), ('min(uom)', None, None),
    ('min(product) and 5', {'volume': 1.0}, None),
    ('product.volume and min(product)', {'volume': 3.0}, None),
    ('product.volume and product.weight and max(product)', {'volume': 3.0, 'weight': 4.0}, None),
    ('product.volume and min(product) + 1', {'volume': 3.0}, None),
    ('product.volume and -min(product)', {'volume': 3.0}, None),
    ('product.volume and min(product) < 1', {'volume': 3.0}, None),
    ('min(product) < product.volume', {'volume': 3.0}, None),
    ('product.volume * 0 + product.weight * 0 + (min(product) < max(product))', {'volume': 3.0, 'weight': 4.0}, None),
    ('product.volume * 0 + product.weight * 0 + (min(product) <= max(product))', {'volume': 3.0, 'weight': 4.0}, None),
    ('product.volume * 0 + product.weight * 0 + (min(product) > max(product))', {'volume': 3.0, 'weight': 4.0}, None),
    ('product.volume * 0 + product.weight * 0 + (max(product) >= min(product))', {'volume': 3.0, 'weight': 4.0}, None),
    ('product.volume * 0 + (min(product) < max(product))', {'volume': 3.0}, None),
    ('product.volume * 0 + (min(product) <= max(product))', {'volume': 3.0}, None),
    ('product.volume * 0 + (min(min(product)) < max(max(product)))', {'volume': 3.0}, None),
    ('product.volume * 0 + product.weight * 0 + uom.relative_factor * 0 + (min(min(product), max(product)) < max(uom))',
     {'volume': 3.0, 'weight': 4.0}, {'relative_factor': 2.0}),
    ('product.volume * 0 + (min(min(product), 1) < 2)', {'volume': 3.0}, None),
    ('product.volume and min(min(product)) and 3', {'volume': 3.0}, None),
    ('product.volume and (min(product) and 0.5)', {'volume': 3.0}, None),
    ('product.volume * 0 + 1 and (min(product) or 7)', {'volume': 3.0}, None),
    ('product.volume and uom.relative_factor and min(product, uom)', {'volume': 3.0}, {'relative_factor': 2.0}),
    ('product.volume and min(product, product)', {'volume': 3.0}, None),
    ('product.volume and min(product, 1)', {'volume': 3.0}, None),
    ('uom.relative_factor and min(uom)', None, {'relative_factor': 2.0}),
    ('uom.relative_factor and min(uom) and 5', None, {'relative_factor': 2.0}),
]
for formula, product_values, uom_values in FOLLOW_UP_FORMULAS:
    n = len(cases)
    cases.append(run_case(f'formula-eval-{n:03d}', 'follow-up', [spec_of('code', 1, None, True, False, formula)],
                          rng.choice(PRICES), rng.choice(QUANTITIES), product_values=product_values, uom_values=uom_values))

write_doc('formula-eval', GENERATOR, cases, {
    'version': 8, 'kind': 'formula-eval',
    'call': 'the body of account.tax.compute_all (account/models/account_tax.py:4930-4985) with product_uom_id, on taxes created '
            'with amount_type code; account.tax.compute_all itself when the case has no unit of measure',
    'rng': {'name': 'random.Random(seed)', 'pinnedCases': len(PINNED_FORMULAS) + 16, 'followUpCases': len(FOLLOW_UP_FORMULAS)},
})
