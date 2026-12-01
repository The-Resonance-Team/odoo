# Generators shared by the document scopes (after capture-document-common.py, before capture-<scope>.py):
# tax specs, base lines and the helpers that build them. Moving code here must not change the order of the
# `rng` calls, or the recorded vectors change.

P = lambda amount, sequence=1, override=None, affected=True, base=False: spec('percent', amount, sequence, override, affected, base)  # noqa: E731


def L(price_unit, quantity=1.0, discount=0.0, passed=None, refund=False):
    return {'priceUnit': price_unit, 'quantity': float(quantity), 'discount': float(discount), 'isRefund': refund, 'passed': passed}


SEQUENCES = [1, 1, 2, 3, 5, 10]
DISCOUNTS = [0.0, 0.0, 0.0, 0.0, 5.0, 10.0, 12.5, 15.0, 33.3, 50.0, 100.0, -10.0, 0.1]


def gen_leaf():
    amount_type = rng.choice(['percent', 'percent', 'percent', 'division', 'fixed'])
    return spec(amount_type, gen_amount(amount_type), rng.choice(SEQUENCES), rng.choice([None, None, INC, INC, EXC]),
                rng.choice([True, True, False]), rng.random() < 0.3)


def gen_specs():
    """Standalone leaves and groups; a group is created after its children."""
    specs = [gen_leaf() for _ in range(rng.choice([1, 1, 2, 2, 3]))]
    if rng.random() < 0.25:
        children = list(range(len(specs), len(specs) + rng.choice([1, 2])))
        specs.extend(gen_leaf() for _ in children)
        specs.append(group(children, rng.choice(SEQUENCES), rng.random() < 0.3))
    return specs


def top_level(specs):
    children = {j for s in specs for j in s.get('children', [])}
    return [i for i in range(len(specs)) if i not in children]


def gen_price_unit():
    return rng.choice([gen_price(), gen_price(), rng.randint(0, 20_000) / 100.0, rng.randint(0, 3_000_000) / 100_000.0])


def gen_lines(specs, count, plain):
    tops = top_level(specs)
    main = tops[:]
    rng.shuffle(main)
    lines = []
    for _ in range(count):
        if rng.random() < 0.6:
            passed = main
        else:
            passed = rng.sample(tops, rng.randint(0, len(tops)))
        lines.append({
            'priceUnit': gen_price_unit(),
            'quantity': gen_quantity() if not plain else rng.choice([1.0, 1.0, 2.0, 3.0]),
            'discount': 0.0 if plain else rng.choice(DISCOUNTS),
            'isRefund': False if plain else rng.random() < 0.12,
            'passed': passed,
        })
    return lines


def fill_passed(specs, lines):
    for line in lines:
        if line['passed'] is None:
            line['passed'] = top_level(specs)
    return lines


# Currencies of the multi-currency documents: each case creates its own (rounding in {1, 0.1, 0.01, 0.05, 0.001,
# 0.0001}) with a `res.currency.rate` row, and the effective rate is read back from Odoo.
ROUNDINGS = [1.0, 0.1, 0.01, 0.05, 0.001, 0.0001]
BUILTIN = ['USD', 'JPY', 'KWD']
RATES = [0.5, 2.0, 1.1, 0.9, 1.17, 0.0067, 145.2, 1234.5678, 3.14159, 0.01, 7.5, 0.25, 4.0, 1.0, 1 / 3, 0.8571428571,
         1.23456789012, 0.001, 91.4857, 0.1 + 0.2, 1.0005, 0.7312]
RATE_DATE = '2000-01-01'
next_currency = 0


def new_currency(rounding, rate):
    """A fresh currency with a rate row (None: no row, the rate is 1.0)."""
    global next_currency
    while True:
        name = 'Q' + chr(65 + next_currency // 26 % 26) + chr(65 + next_currency % 26)
        next_currency += 1
        if not env['res.currency'].with_context(active_test=False).search_count([('name', '=', name)]):  # noqa: F821
            break
    currency = env['res.currency'].create({'name': name, 'symbol': name, 'rounding': rounding})  # noqa: F821
    if rate is not None:
        env['res.currency.rate'].create({'currency_id': currency.id, 'name': RATE_DATE, 'rate': rate})  # noqa: F821
    CURRENCIES[name] = currency
    return currency


def gen_rate():
    return rng.choice(RATES) if rng.random() < 0.8 else round(rng.uniform(0.001, 500.0), rng.choice([2, 4, 6]))


def setup_currencies(document_rounding, company_kind, document_rate, company_rate):
    """`company_kind`: 'same' (the document currency is the company currency), a built-in currency name, or a
    rounding for a created company currency (with `company_rate`). Returns the document and company currencies
    and sets their local ids."""
    document = new_currency(document_rounding, document_rate)
    if company_kind == 'same':
        company_currency = document
    elif isinstance(company_kind, str):
        company_currency = CURRENCIES[company_kind]
    else:
        company_currency = new_currency(company_kind, company_rate)
    CURRENCY_LOCAL_ID.clear()
    CURRENCY_LOCAL_ID[document.name] = 1
    if company_currency != document:
        CURRENCY_LOCAL_ID[company_currency.name] = 2
    return document, company_currency
