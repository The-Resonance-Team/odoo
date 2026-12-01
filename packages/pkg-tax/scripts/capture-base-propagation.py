# Scope `base-propagation`: `include_base_amount`, `is_base_affected`, price-included taxes and the special
# modes together, which is what `_propagate_extra_taxes_base` and `same_batch` decide. A few cases wrap two
# taxes in a group. Used after capture-common.py (`spec`, `group`, `INC`, `EXC`, the generators, `run_case`).
GENERATOR = 'base-propagation-random-v1'

MODES = [False, 'total_excluded', 'total_included']


def tax(amount_type, amount, sequence, override=None, base=False, affected=True):
    return spec(amount_type, amount, sequence, override, affected, base)


# The scenarios in the comments of `_propagate_extra_taxes_base` (account_tax.py:1017-1085). The second tax
# is built with `is_base_affected` true and false, and each is run with the three special modes.
# (builder of the specs from `affected`, prices)
SCENARIOS = [
    (lambda a: [tax('fixed', 1.0, 1, EXC, True), tax('percent', 10.0, 2, INC, affected=a)], [120.0]),
    (lambda a: [tax('fixed', 1.0, 1, INC), tax('percent', 10.0, 2, INC, affected=a)], [122.0]),
    (lambda a: [tax('percent', 10.0, 1, INC), tax('percent', 10.0, 2, EXC, affected=a)], [121.0, 110.0]),
    (lambda a: [tax('fixed', 1.0, 1, INC, True), tax('percent', 10.0, 2, INC, affected=a)], [121.0, 109.0]),
    (lambda a: [tax('percent', 10.0, 1, EXC, True), tax('percent', 10.0, 2, EXC, affected=a)], [121.0, 100.0]),
    (lambda a: [tax('fixed', 1.0, 1, EXC), tax('percent', 10.0, 2, EXC, affected=a)], [122.0, 110.0]),
]

PINNED = []
for build, prices in SCENARIOS:
    for affected in (True, False):
        for mode in MODES:
            for price in prices:
                PINNED.append((build(affected), price, 1.0, {'special_mode': mode}))

for mode in MODES:
    # Adjacent include_base_amount taxes: separate batches when the later one is base affected, one batch otherwise.
    for affected in (True, False):
        PINNED.append(([tax('percent', 10.0, 1, base=True), tax('percent', 20.0, 2, base=True, affected=affected)],
                       100.0, 1.0, {'special_mode': mode}))
        PINNED.append(([tax('percent', 10.0, 1, INC, True), tax('percent', 20.0, 2, INC, True, affected)],
                       132.0, 1.0, {'special_mode': mode}))
    # A division batch that sums to 100% with include_base_amount (exact `== 1.0` guard), excluded and included.
    PINNED.append(([tax('division', 60.0, 1, EXC, True), tax('division', 40.0, 2, EXC, True, False)], 100.0, 1.0, {'special_mode': mode}))
    PINNED.append(([tax('division', 100.0, 1, EXC, True)], 100.0, 1.0, {'special_mode': mode}))
    # A price-included batch that sums to -100% with include_base_amount (exact `!= -1` guard).
    PINNED.append(([tax('percent', -50.0, 1, INC, True), tax('percent', -50.0, 2, INC, True, False)], 100.0, 1.0, {'special_mode': mode}))

PINNED += [
    # Shapes of Odoo's test_random_case_8 and test_fixed_tax_price_included_affect_base_on_0.
    ([tax('percent', -20.0, 1), tax('percent', 4.0, 1, base=True), tax('percent', 22.0, 1)], 50.0, 1.0, {}),
    ([tax('fixed', 0.05, 1, INC, True)], 0.0, 1.0, {}),
    ([tax('fixed', 0.05, 1, INC, True)], -0.0, 1.0, {}),
    # Floating-point buckets.
    ([tax('percent', 10.0, 1, base=True), tax('percent', 10.0, 2)], 1.005, 1.0, {}),
    ([tax('percent', 10.0, 1, INC, True), tax('percent', 10.0, 2, INC)], 2.675, 1.0, {}),
    ([tax('percent', 10.1, 1, base=True), tax('percent', 20.2, 2, INC)], 0.1 + 0.2, 1.0, {}),
    ([tax('percent', 0.1, 1, INC, True), tax('percent', 0.2, 2, INC, True), tax('percent', 0.3, 3, INC)], 100.0, 3.0, {}),
    ([tax('percent', 21.0, 1, INC, True), tax('fixed', 1.0, 2, INC, True)], 1e11 + 0.37, 3.0, {}),
    ([tax('percent', 19.0, 1, base=True), tax('fixed', 2.5, 2, INC, True), tax('percent', 5.0, 3)], 123456789.12, 7.0, {}),
    ([tax('fixed', 3.0, 1, INC, True), tax('percent', 7.0, 2, INC)], -123.45, 2.0, {}),
    ([tax('fixed', 3.0, 1, EXC, True), tax('percent', 10.0, 2)], 50.0, -3.0, {}),
    ([tax('percent', 21.0, 1, base=True), tax('percent', 5.0, 2)], 10.0, 0.0, {}),
    ([tax('percent', 21.0, 1, base=True), tax('percent', 5.0, 2)], 10.0, -0.0, {}),
    ([tax('percent', 21.0, 1, INC, True), tax('percent', 5.0, 2, INC)], 10.0, 10 / 3.0, {}),
    ([tax('percent', 10.0, 1, INC, True), tax('percent', 5.0, 2, INC)], 1234.0, 3.0, {'currency_name': 'JPY'}),
    ([tax('percent', 15.0, 1, INC, True), tax('fixed', 0.125, 2, INC, True)], 12.345, 2.0, {'currency_name': 'KWD'}),
    # Two of the taxes wrapped in a group.
    ([tax('percent', 10.0, 1, base=True), tax('percent', 10.0, 2), tax('percent', 5.0, 3), group([0, 1], 1)],
     100.0, 1.0, {'passed': [3, 2]}),
    ([tax('fixed', 1.0, 1, INC, True), tax('percent', 10.0, 2, INC), tax('percent', 5.0, 3, EXC), group([0, 1], 2)],
     120.0, 1.0, {'passed': [3, 2], 'special_mode': 'total_excluded'}),
]


def gen_leaf(sequence):
    amount_type = rng.choice(['percent', 'percent', 'division', 'fixed'])
    return tax(amount_type, gen_amount(amount_type), sequence, rng.choice([None, None, INC, INC, EXC]),
               rng.random() < 0.5, rng.random() < 0.5)


def gen_specs():
    specs = [gen_leaf(rng.choice([1, 1, 2, 3, 5])) for _ in range(rng.choice([2, 2, 3, 4]))]
    if len(specs) >= 2 and rng.random() < 0.15:
        specs.append(group(rng.sample(range(len(specs)), 2), rng.choice([1, 2, 3, 5])))
    return specs


cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_case(f'base-propagation-{n:03d}', specs, price_unit, quantity, **kwargs))

for n in range(len(PINNED), meta['cases']):
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice(MODES),
    }
    cases.append(run_case(f'base-propagation-{n:03d}', gen_specs(), gen_price(), gen_quantity(), **kwargs))

write_doc('base-propagation', GENERATOR, cases)
