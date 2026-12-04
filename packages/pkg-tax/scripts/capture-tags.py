# Scope `tags`: `base_tags` and the tags of every tax line for an invoice and a refund, with product tags and
# the subsequent taxes' base tags of an include_base_amount tax. Used after capture-common.py and
# capture-accounting-common.py.
GENERATOR = 'tags-random-v1'


def tagged(base_tags, tax_tags, refund_base_tags=None, refund_tax_tags=None, account='acc_tax_payable'):
    return {
        'invoice': [rep_line('base', 100.0, None, base_tags), rep_line('tax', 100.0, account, tax_tags)],
        'refund': [rep_line('base', 100.0, None, refund_base_tags if refund_base_tags is not None else base_tags),
                   rep_line('tax', 100.0, account, refund_tax_tags if refund_tax_tags is not None else tax_tags)],
    }


T = lambda amount, reps, sequence=1, base=False, affected=True: {  # noqa: E731
    **spec('percent', amount, sequence, None, affected, base), 'reps': reps}

PINNED = [
    ([T(10.0, tagged(['tag_01'], ['tag_02'], ['tag_03'], ['tag_04']))], 100.0, 1.0, {}),
    ([T(10.0, tagged(['tag_01'], ['tag_02'], ['tag_03'], ['tag_04']))], 100.0, 1.0, {'is_refund': True}),
    ([T(10.0, tagged(['tag_01', 'tag_02'], ['tag_03', 'tag_04']))], 100.0, 1.0, {'product_index': 3}),
    ([T(10.0, tagged([], []))], 100.0, 1.0, {'product_index': 4}),
    ([T(10.0, tagged(['tag_01'], ['tag_02'], ['tag_03'], ['tag_04']), 1, True), T(5.0, tagged(['tag_05'], ['tag_06']), 2)], 100.0, 1.0, {}),
    ([T(10.0, tagged(['tag_01'], ['tag_02'], ['tag_03'], ['tag_04']), 1, True), T(5.0, tagged(['tag_05'], ['tag_06'], ['tag_07'], ['tag_08']), 2)], 100.0, 1.0, {'is_refund': True}),
    ([T(10.0, tagged(['tag_01'], ['tag_02']), 1, True), T(5.0, tagged(['tag_05'], ['tag_06']), 2, False, False)], 100.0, 1.0, {}),
    ([T(10.0, tagged(['tag_01'], ['tag_02']), 1, True), T(5.0, tagged(['tag_05'], ['tag_06']), 2, True), T(2.0, tagged(['tag_07'], ['tag_08']), 3)], 100.0, 1.0, {'product_index': 2}),
    ([T(10.0, tagged(['tag_01'], ['tag_02']), 3, True), T(5.0, tagged(['tag_01'], ['tag_06']), 2, True), T(2.0, tagged(['tag_01', 'tag_07'], ['tag_08']), 1)], 100.0, 1.0, {}),
    ([T(10.0, tagged(['tag_01'], ['tag_02']), 1, True), T(5.0, tagged(['tag_05'], ['tag_06']), 2)], 100.0, 1.0, {'rounding_method': 'round_globally', 'product_index': 1}),
]

cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_accounting_case(f'tags-{n:03d}', specs, price_unit, quantity, **kwargs))
for n in range(len(PINNED), meta['cases']):
    cases.append(gen_accounting_case(n, 'tags', max_taxes=4, p_split=0.15, p_reverse=0.15, p_include_base=0.5,
                                     p_group=0.05, tag_rate=0.9, account_rate=0.5))
write_accounting_doc('tags', GENERATOR, cases)
