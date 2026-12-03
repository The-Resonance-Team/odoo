# Scope `groups`: group taxes (`amount_type = 'group'`) mixed with plain taxes. Covers the flatten and
# sort of `_flatten_taxes_and_sort_them`, duplicate ids in the recordset, empty groups, a child that is
# also passed on its own or sits in two groups, and group-level fields that Odoo ignores.
# Used after capture-common.py (`spec`, `group`, `INC`, `EXC`, the generators, `run_case`).
GENERATOR = 'groups-random-v1'

P = lambda amount, sequence=1, override=None, affected=True, base=False: spec('percent', amount, sequence, override, affected, base)  # noqa: E731

# Pinned cases first. Specs are created in list order (a group after its children), so local ids follow it.
# (specs, price_unit, quantity, kwargs); `passed` and `extra_passed` are indices into the specs.
PINNED = [
    # Odoo's docstring: [G, B([A, D, F]), E, C] is computed as [A, D, F, C, E, G]. Specs: A C D E F G, then B.
    ([P(1.0, 1), P(3.0, 3), P(4.0, 4), P(5.0, 5), P(6.0, 6), P(7.0, 7), group([0, 2, 4], 2)], 100.0, 1.0, {'passed': [5, 6, 3, 1]}),
    ([P(10.0), group([0])], 100.0, 1.0, {}),
    ([group([])], 100.0, 1.0, {}),
    ([P(10.0), group([])], 100.0, 1.0, {}),
    ([P(5.0), P(6.0), P(7.0), P(8.0), group([0, 1], 5), group([2, 3], 5)], 100.0, 1.0, {}),
    ([P(5.0, 1), P(6.0, 10), P(7.0, 5), group([0, 1], 3)], 100.0, 1.0, {}),
    ([P(5.0, 1), P(6.0, 2), group([0], 9)], 100.0, 1.0, {'extra_passed': [0]}),
    ([P(5.0, 20), P(6.0, 2), group([0], 2)], 100.0, 1.0, {'extra_passed': [0]}),
    ([P(5.0), P(6.0, 2)], 100.0, 1.0, {'extra_passed': [0]}),
    ([P(5.0), P(6.0, 2), group([0, 1], 3)], 100.0, 1.0, {'extra_passed': [2]}),
    ([P(5.0), P(6.0), P(7.0), group([0, 1], 2), group([1, 2], 3)], 100.0, 1.0, {}),
    ([P(5.0), P(6.0), P(7.0), group([0, 1], 3), group([1, 2], 2)], 100.0, 1.0, {}),
    ([P(5.0), P(6.0), P(7.0), group([0, 1], 2), group([1, 2], 3)], 100.0, 1.0, {'extra_passed': [1]}),
    ([P(10.0, 1, INC), P(5.0, 2, INC), group([0, 1], 1)], 115.5, 1.0, {}),
    ([P(10.0, 1, INC), P(5.0, 2, EXC), P(2.0, 3, INC), group([0, 1, 2], 1)], 115.5, 1.0, {}),
    ([P(10.0, 1, INC), P(5.0, 2), group([0, 1], 1, True)], 100.0, 1.0, {}),
    ([P(10.0, 1, base=True), P(5.0, 2), group([0, 1], 1, True)], 100.0, 1.0, {}),
    ([spec('division', 10.0), spec('fixed', 10.0, 2), spec('percent', 10.0, 3), group([1, 2], 4)], 200.0, 1.0, {'passed': [3, 0]}),
    ([spec('percent', 0.0, 1, INC), spec('percent', 8.0, 1, INC), group([0], 5), group([1], 6)], 124.4, 1.0, {}),
    ([P(10.0, 1, INC), P(5.0, 2, EXC), group([0, 1], 1), P(3.0, 4)], 121.0, 1.0, {'special_mode': 'total_excluded'}),
    ([P(10.0, 1, EXC), P(5.0, 2, EXC), group([0, 1], 1), P(3.0, 4)], 121.0, 1.0, {'special_mode': 'total_included'}),
    ([spec('fixed', 1.0, 1, EXC), P(10.0, 2, EXC), group([0, 1], 1)], 122.0, 1.0, {'special_mode': 'total_included'}),
    ([P(21.0), P(6.0, 2), group([0, 1], 1)], 127.0, 1.0, {'document_tax_mode': INC}),
    ([P(21.0), P(6.0, 2), group([0, 1], 1)], 100.0, 1.0, {'document_tax_mode': EXC, 'company_price_include': INC}),
    ([P(21.0), spec('fixed', 2.0, 2), group([0, 1], 1)], 100.0, 1.0, {'company_price_include': INC}),
    ([P(10.0, 1, INC), P(5.0, 2, INC), group([0, 1], 1)], 1234.0, 3.0, {'currency_name': 'JPY'}),
    ([P(15.0, 1, INC), spec('fixed', 0.125, 2, INC), group([0, 1], 1)], 12.345, 2.0, {'currency_name': 'KWD'}),
]

SEQUENCES = [1, 1, 2, 3, 5, 10]


def gen_leaf():
    amount_type = rng.choice(['percent', 'percent', 'division', 'fixed'])
    return spec(amount_type, gen_amount(amount_type), rng.choice(SEQUENCES), rng.choice([None, None, INC, INC, EXC]),
                rng.choice([True, True, False]), rng.random() < 0.3)


def gen_case_specs():
    """Children first, then standalone leaves, then the groups (a group is created after its children)."""
    specs, ranges = [], []
    for _ in range(rng.choice([1, 1, 2, 3])):
        count = rng.choice([1, 2, 3])
        ranges.append(list(range(len(specs), len(specs) + count)))
        specs.extend(gen_leaf() for _ in range(count))
    standalone = []
    for _ in range(rng.choice([0, 0, 1, 2])):
        standalone.append(len(specs))
        specs.append(gen_leaf())
    group_specs = [group(children, rng.choice(SEQUENCES), rng.random() < 0.3) for children in ranges]
    if rng.random() < 0.05:
        group_specs.append(group([], rng.choice(SEQUENCES)))
    extra = []
    # Structural quirks: a child in a second group, a child also passed on its own, a duplicate passed.
    for i, g in enumerate(group_specs):
        others = [c for j, h in enumerate(group_specs) if j != i for c in h['children']]
        if others and rng.random() < 0.08:
            g['children'] = sorted(set(g['children'] + [rng.choice(others)]))
        if g['children'] and rng.random() < 0.15:
            extra.append(rng.choice(g['children']))
    if standalone and rng.random() < 0.10:
        extra.append(rng.choice(standalone))
    first_group = len(specs)
    specs.extend(group_specs)
    if group_specs and rng.random() < 0.10:
        extra.append(first_group + rng.randrange(len(group_specs)))
    return specs, extra


cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_case(f'groups-{n:03d}', specs, price_unit, quantity, **kwargs))

for n in range(len(PINNED), meta['cases']):
    specs, extra = gen_case_specs()
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice([False, False, 'total_excluded', 'total_included']),
        'extra_passed': extra,
    }
    cases.append(run_case(f'groups-{n:03d}', specs, gen_price(), gen_quantity(), **kwargs))

write_doc('groups', GENERATOR, cases)
