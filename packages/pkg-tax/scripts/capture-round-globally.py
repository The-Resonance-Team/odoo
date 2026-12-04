# Scope `round-globally`: documents of 1 to 8 base lines in one currency (the document currency is the
# company currency, rate 1.0), with `round_globally` and `round_per_line`, line discounts, price-included
# and excluded taxes, percent, division and fixed taxes, groups, `include_base_amount` and refund lines.
# Single-line cases without discount are also passed to `compute_all`.
# Used after capture-common.py and capture-document-common.py.
GENERATOR = 'round-globally-random-v1'
CALL = ('account.tax._add_tax_details_in_base_lines + _round_base_lines_tax_details with the company rounding method, '
        'and account.tax.compute_all for single-line cases without discount')

# (specs, lines, kwargs): `passed` None means every top-level spec in index order.
PINNED = [
    # test_dispatch_delta_on_base_lines, test_dispatch_delta_on_net_zero_tax, and the examples in the docstrings.
    ([P(21.0)], [L(10.04, 1.0, 10)] + [L(1.04, 1.0, 10)] * 10, {}),
    ([P(19.99)], [L(19.99), L(19.99), L(-39.98)], {}),
    ([P(7.0)], [L(p, 4.0, 30) for p in (1068.0, 46.0, 46.0, 298.0, 5.0)] + [L(-4096.4)], {}),
    ([P(21.0, 1, INC)], [L(21.53), L(21.53)], {}),
    ([P(23.0)], [L(12.12, 12.12), L(12.12, 12.12)], {}),
    ([P(10.0, 1, INC), P(10.0, 2, INC)], [L(100.0), L(100.0), L(100.0)], {}),
    ([P(21.0, 1, INC)], [L(0.1 + 0.2), L(1.005), L(2.675)], {}),
    ([P(20.0, -1, base=True), P(18.0)], [L(2000.0, 5.0, 20.0), L(33.33, 3.0, 5.0)], {}),
    ([spec('division', 10.0, 1, INC), spec('fixed', 1.0, 2)], [L(99.99), L(49.5, 3.0), L(0.01)], {}),
    ([P(21.0), P(6.0, 2)], [L(0.0), L(-0.0), L(5.0, 0.0), L(5.0, -0.0)], {}),
    ([P(21.0)], [L(10.0, 1.0, 100.0), L(10.0), L(10.0, 1.0, -10.0)], {}),
    ([P(5.0), P(6.0, 2), group([0, 1], 3)], [L(33.33, 3.0), L(12.5, 7.0, 3.0)], {}),
    ([P(15.0, 1, INC)], [L(12.345, 2.0), L(1.001, 3.0), L(0.5, 3.0)], {'currency_name': 'KWD'}),
    ([P(10.0, 1, INC)], [L(1234.0, 3.0), L(77.0, 5.0), L(5.0, 9.0)], {'currency_name': 'JPY'}),
    ([P(21.0)], [L(1e11 + 0.37, 3.0), L(123456789.12, 7.0)], {}),
    ([P(21.0), P(10.0, 2)], [L(100.0), L(100.0, 1.0, 0.0, [0]), L(50.0, 1.0, 0.0, [1]), L(25.0, 1.0, 0.0, [])], {}),
    ([P(7.0)], [L(10.0), L(10.0, 1.0, 0.0, None, True), L(10.0)], {}),
]

cases = []
for n, (specs, lines, kwargs) in enumerate(PINNED):
    lines = fill_passed(specs, [dict(line) for line in lines])
    cases.append(run_document(f'round-globally-{n:03d}', specs, lines, **kwargs))

SINGLE_LINE = 40  # the last cases: one line, no discount, no refund, also passed to compute_all
for n in range(len(PINNED), meta['cases']):
    single = n >= meta['cases'] - SINGLE_LINE
    specs = gen_specs()
    lines = gen_lines(specs, 1 if single else rng.choice([2, 2, 3, 4, 5, 6, 8]), single)
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),
        'rounding_method': rng.choice(['round_globally', 'round_globally', 'round_globally', 'round_per_line']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice([False, False, False, 'total_excluded', 'total_included']),
        'with_compute_all': single,
    }
    cases.append(run_document(f'round-globally-{n:03d}', specs, lines, **kwargs))

write_document_doc('round-globally', GENERATOR, cases, CALL)
