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


