# Scope `cash-basis`: taxes with `tax_exigibility = 'on_payment'` and a transition account, mixed with
# `on_invoice` taxes, with and without `include_caba_tags`: the tags, the account swap
# (`_get_aml_target_tax_account`) and `total_void`. Used after capture-common.py and capture-accounting-common.py.
GENERATOR = 'cash-basis-random-v1'
EXTRA_TAX_FIELDS = True


def caba(percent, exigibility, transition, base_tags, tax_tags, account='acc_tax_payable', sequence=1, base=False):
    reps = {side: [rep_line('base', 100.0, None, base_tags), rep_line('tax', 100.0, account, tax_tags)] for side in ('invoice', 'refund')}
    return {**spec('percent', percent, sequence, None, True, base), 'reps': reps, 'exigibility': exigibility, 'transition': transition}


# (specs, price_unit, quantity, kwargs)
PINNED = [
    ([caba(10.0, 'on_invoice', None, ['tag_01'], ['tag_02'])], 100.0, 1.0, {}),
    ([caba(10.0, 'on_payment', 'acc_tax_receivable', ['tag_01'], ['tag_02'])], 100.0, 1.0, {}),
    ([caba(10.0, 'on_payment', 'acc_tax_receivable', ['tag_01'], ['tag_02'])], 100.0, 1.0, {'include_caba_tags': True}),
    ([caba(10.0, 'on_payment', None, ['tag_01'], ['tag_02'])], 100.0, 1.0, {}),
    ([caba(10.0, 'on_payment', None, ['tag_01'], ['tag_02'])], 100.0, 1.0, {'include_caba_tags': True}),
    ([caba(10.0, 'on_payment', 'acc_tax_receivable', ['tag_01'], ['tag_02'], account=None)], 100.0, 1.0, {}),
    ([caba(10.0, 'on_payment', 'acc_tax_receivable', ['tag_01'], ['tag_02'])], 100.0, 1.0, {'is_refund': True, 'product_index': 3}),
    ([caba(10.0, 'on_payment', 'acc_tax_receivable', ['tag_01'], ['tag_02'], base=True), caba(5.0, 'on_invoice', None, ['tag_03'], ['tag_04'], sequence=2)], 100.0, 1.0, {}),
    ([caba(10.0, 'on_invoice', None, ['tag_01'], ['tag_02'], base=True), caba(5.0, 'on_payment', 'acc_tax_payable', ['tag_03'], ['tag_04'], sequence=2)], 100.0, 1.0, {}),
    ([caba(10.0, 'on_payment', 'acc_tax_payable', ['tag_01'], ['tag_02'], base=True), caba(5.0, 'on_payment', 'acc_tax_receivable', ['tag_03'], ['tag_04'], sequence=2)], 100.0, 1.0, {'include_caba_tags': True}),
    ([caba(10.0, 'on_payment', 'acc_tax_payable', ['tag_01'], ['tag_02'])], 1234.0, 3.0, {'currency_name': 'JPY', 'rounding_method': 'round_globally'}),
]

cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_accounting_case(f'cash-basis-{n:03d}', specs, price_unit, quantity, **kwargs))
for n in range(len(PINNED), meta['cases']):
    cases.append(gen_accounting_case(n, 'cash-basis', max_taxes=3, p_split=0.3, p_reverse=0.2, p_include_base=0.4,
                                     p_group=0.1, tag_rate=0.7, account_rate=0.7, p_caba=0.5))
write_accounting_doc('cash-basis', GENERATOR, cases)
