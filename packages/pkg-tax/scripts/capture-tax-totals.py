# Scope `tax-totals`: `_get_tax_totals_summary` without cash rounding, on documents of 1 to 8 base lines in the
# document currency (built-in, or created with a rounding and a rate row), with tax groups (sequence,
# `preceding_subtotal`, `pos_receipt_label`), percent, division, fixed and group taxes, price-included and
# excluded taxes, `include_base_amount`, discounts, refunds, both rounding methods and the special modes.
# Used after capture-common.py, capture-document-common.py, capture-document-generators.py and
# capture-totals-common.py.
GENERATOR = 'tax-totals-random-v1'

# (specs, group specs, group of each spec, lines, kwargs): hand-picked shapes: a fixed-only group, a division group
# with price-included taxes, groups ordered against their ids, a shared label, no tax at all.
G = lambda name, sequence=1, preceding=None, label=None: {'name': name, 'sequence': sequence, 'precedingSubtotal': preceding, 'posReceiptLabel': label}  # noqa: E731
PINNED = [
    ([P(10.0), P(21.0)], [G('a'), G('b')], [0, 1], [L(100.0), L(50.0, 2.0, 10.0, [0])], {}),
    ([spec('fixed', 1.5, 1), spec('fixed', 2.0, 2)], [G('a')], [0, 0], [L(10.0, 3.0), L(5.0)], {}),
    ([spec('fixed', 1.5, 1), P(10.0, 2)], [G('a'), G('b')], [0, 1], [L(10.0, 3.0), L(5.0)], {}),
    ([spec('division', 10.0, 1, INC), spec('division', 5.0, 2, INC)], [G('a')], [0, 0], [L(99.99), L(49.5, 3.0)], {}),
    ([spec('division', 10.0, 1, INC), spec('fixed', 1.0, 2)], [G('a'), G('b')], [0, 1], [L(99.99), L(0.01)], {}),
    ([P(10.0), P(25.0), P(42.0)], [G('a', 2, 'Subtotal A'), G('b', 1), G('c', 3, 'Subtotal B')], [0, 1, 2],
     [L(1000.0, passed=[]), L(1000.0, passed=[0]), L(100.0, passed=[1]), L(200.0)], {}),
    ([P(10.0, 1, base=True), P(20.0, 2), P(50.0, 3)], [G('a', 1, 'Subtotal A'), G('b', 2, 'Subtotal B')], [0, 0, 1],
     [L(1000.0)], {}),
    ([P(6.0, 1, base=True), P(6.0, 1, base=True, affected=False), P(3.0)], [G('a')], [0, 0, 0],
     [L(15.89), L(15.89)], {'rounding_method': 'round_per_line'}),
    ([P(21.0)], [G('a', 1, None, 'LBL')], [0], [L(5.75, 5.0, 18.0)] * 6, {}),
    ([P(21.0)], [G('a')], [0], [L(10.0, passed=[]), L(20.0, passed=[])], {}),
    ([P(21.0), P(10.0, 2)], [G('a', 5), G('b', 5)], [0, 1], [L(33.33, 3.0), L(12.5, 7.0, 3.0)], {}),
]

cases = []
for n, (specs, group_specs, group_of, lines, kwargs) in enumerate(PINNED):
    lines = fill_passed(specs, [dict(line) for line in lines])
    currency = CURRENCIES['USD']
    CURRENCY_LOCAL_ID.clear()
    CURRENCY_LOCAL_ID['USD'] = 1
    kwargs = {'rounding_method': 'round_globally', **kwargs}
    cases.append(run_totals(f'tax-totals-{n:03d}', specs, group_specs, group_of, lines, currency, currency, **kwargs))

for n in range(len(PINNED), meta['cases']):
    specs = gen_specs()
    group_specs = gen_group_specs()
    group_of = gen_group_of(specs, group_specs)
    lines = gen_lines(specs, rng.choice([1, 2, 2, 3, 4, 5, 6, 8]), False)
    document, company_currency = gen_currencies()
    kwargs = gen_totals_kwargs()
    cases.append(run_totals(f'tax-totals-{n:03d}', specs, group_specs, group_of, lines, document, company_currency, **kwargs))

write_document_doc('tax-totals', GENERATOR, cases, TOTALS_CALL)
