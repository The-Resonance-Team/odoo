# Scope `reverse-charge`: taxes with a negative tax line (`has_negative_factor`), alone or mixed with other
# taxes, with price-include overrides, groups, include_base_amount, negative prices and a -0 price.
# Used after capture-common.py and capture-accounting-common.py.
GENERATOR = 'reverse-charge-random-v1'


def reverse(percent_split=(100.0,), negative=(-100.0,), account='acc_tax_payable'):
    lines = [rep_line('base', 100.0)]
    lines += [rep_line('tax', p, account) for p in percent_split]
    lines += [rep_line('tax', p, 'acc_tax_receivable') for p in negative]
    return {'invoice': lines, 'refund': lines}


R = lambda amount, reps, sequence=1, override=None, base=False: {  # noqa: E731
    **spec('percent', amount, sequence, override, True, base), 'reps': reps}
PLAIN = {'invoice': [rep_line('base', 100.0), rep_line('tax', 100.0)], 'refund': [rep_line('base', 100.0), rep_line('tax', 100.0)]}

PINNED = [
    # test_random_case_10_reverse_charge, and with the override that must change nothing.
    ([R(21.0, reverse())], 100.0, 1.0, {}),
    ([R(21.0, reverse(), override=INC)], 100.0, 1.0, {}),
    ([R(21.0, reverse())], 100.0, 1.0, {'rounding_method': 'round_globally'}),
    ([R(21.0, reverse(), override=INC)], 100.0, 1.0, {'document_tax_mode': INC, 'company_price_include': INC}),
    ([R(21.0, reverse())], 100.0, 1.0, {'special_mode': 'total_included'}),
    ([R(21.0, reverse())], 100.0, 1.0, {'special_mode': 'total_excluded'}),
    ([R(21.0, reverse())], 100.0, 1.0, {'is_refund': True}),
    ([R(20.0, reverse())], 1000.0, 1.0, {}),
    ([R(0.0, reverse())], 100.0, 1.0, {}),
    ([R(21.0, reverse())], -0.0, 1.0, {}),
    ([R(21.0, reverse())], -100.0, 1.0, {}),
    ([R(21.0, reverse(negative=(-50.0, -50.0)))], 0.1, 1.0, {}),
    ([R(10.0, reverse((40.0, 60.0), (-33.33, -66.67)))], 0.15, 1.0, {}),
    ([R(21.0, reverse()), R(10.0, PLAIN, 2)], 100.0, 1.0, {}),
    ([R(10.0, PLAIN, 1), R(21.0, reverse(), 2, base=True)], 100.0, 1.0, {}),
    ([R(10.0, PLAIN, 1, INC), R(21.0, reverse(), 2)], 110.0, 1.0, {}),
    ([R(21.0, reverse(), 1, base=True), R(5.0, PLAIN, 2)], 100.0, 1.0, {}),
    ([R(21.0, reverse(), 1, base=True), R(5.0, PLAIN, 2)], 100.0, 1.0, {'rounding_method': 'round_globally'}),
    ([R(21.0, reverse()), R(21.0, reverse())], 100.0, 1.0, {}),
    ([R(21.0, reverse())], 1234.0, 3.0, {'currency_name': 'JPY'}),
    ([R(21.0, reverse())], 12.345, 2.0, {'currency_name': 'KWD'}),
]

cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_accounting_case(f'reverse-charge-{n:03d}', specs, price_unit, quantity, **kwargs))
for n in range(len(PINNED), meta['cases']):
    cases.append(gen_accounting_case(n, 'reverse-charge', max_taxes=3, p_split=0.3, p_reverse=0.7, p_include_base=0.3,
                                     p_group=0.1, tag_rate=0.3, account_rate=0.7))
write_accounting_doc('reverse-charge', GENERATOR, cases)
