# Scope `aggregate` (version 5, kind `document`): whole documents on taxes with repartition lines, accounts, tags,
# reverse charge and cash-basis taxes. Per case: `_add_tax_details_in_base_lines`, `_round_base_lines_tax_details`
# and `_add_accounting_data_in_base_lines_tax_details` (account/models/account_tax.py:1809-1822, 2229-2339,
# 2548-2559), then `_aggregate_base_lines_tax_details` and `_aggregate_base_lines_aggregated_values` (:2566-2770)
# grouped by the accounting grouping key of the first, and of the last, repartition line of each tax data
# (`_prepare_base_line_tax_repartition_grouping_key`, :2359; None for a tax data without lines). Recorded: the
# tax details of every line, its tags, every repartition line's amounts, account, tags and grouping key, and
# the aggregated amounts of each grouping key. Partners, accounts, tags and analytic accounts are symbolic names;
# taxes, repartition lines and currencies are local integers. Used after capture-common.py,
# capture-document-common.py and capture-accounting-common.py. Nothing is committed: the transaction is rolled back.
GENERATOR = 'aggregate-random-v1'
AGGREGATE_VERSION = 5
EXTRA_TAX_FIELDS = True

PARTNERS = {p.name: p for p in env['res.partner'].create([{'name': f'partner_{n}'} for n in (1, 2, 3)])}  # noqa: F821
ANALYTIC_PLAN = env['account.analytic.plan'].create({'name': 'plan_1'})  # noqa: F821
ANALYTIC = {a.name: a for a in env['account.analytic.account'].create([{'name': f'ana_{n}', 'plan_id': ANALYTIC_PLAN.id} for n in (1, 2, 3)])}  # noqa: F821
PARTNER_SYMBOL = {p.id: name for name, p in PARTNERS.items()}
ANALYTIC_SYMBOL = {str(a.id): name for name, a in ANALYTIC.items()}
DISTRIBUTIONS = [None, None, {'ana_1': 100.0}, {'ana_2': 100.0}, {'ana_1': 60.0, 'ana_2': 40.0}, {'ana_1,ana_3': 100.0}]


def odoo_distribution(distribution):
    if not distribution:
        return None
    return {','.join(str(ANALYTIC[n].id) for n in key.split(',')): pct for key, pct in distribution.items()}


def symbolic_distribution(distribution):
    if not distribution:
        return None
    return {','.join(ANALYTIC_SYMBOL[i] for i in key.split(',')): pct for key, pct in distribution.items()}


def camel(name):
    head, *tail = name.split('_')
    return head + ''.join(part.title() for part in tail)


def key_output(key, local, line_local, currency_local):
    if not key:
        return None
    return {
        'taxRepartitionLineId': line_local[key['tax_repartition_line_id']],
        'partnerId': PARTNER_SYMBOL[key['partner_id']] if key['partner_id'] else None,
        'currencyId': currency_local[key['currency_id']],
        'groupTaxId': local[key['group_tax_id']] if key['group_tax_id'] else None,
        'analyticDistribution': symbolic_distribution(key['analytic_distribution']),
        'accountId': ACCOUNT_SYMBOL[key['account_id']] if key['account_id'] else None,
        'taxIds': [local[i] for i in key['tax_ids'][0][2]],
        'taxTagIds': [TAG_SYMBOL[i] for i in key['tax_tag_ids'][0][2]],
        'keepZeroLine': key['__keep_zero_line'],
    }


def aggregated_output(values_per_key, local, line_local, currency_local):
    return [{
        'groupingKey': key_output(grouping_key, local, line_local, currency_local),
        # Odoo builds these keys from a Python set (account_tax.py:2747), so their order follows the hash seed of
        # the process: sort them so a recapture is byte-identical. The order is not part of the contract.
        'amounts': dict(sorted((camel(k), v) for k, v in values.items() if isinstance(v, float))),
        'lines': [[base_line['id'], [local[d['tax'].id] for d in taxes_data]] for base_line, taxes_data in values['base_line_x_taxes_data']],
    } for grouping_key, values in values_per_key.items()]


def run_aggregate_case(name, specs, lines, currency_name='USD', rounding_method='round_globally', include_caba_tags=False,
                       company_price_include='tax_excluded'):
    currency = CURRENCIES[currency_name]  # noqa: F821
    company.currency_id = currency  # noqa: F821
    company.tax_calculation_rounding_method = rounding_method  # noqa: F821
    created = create_taxes_with_lines(name, specs, company_price_include)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    all_lines = sum((tax.invoice_repartition_line_ids + tax.refund_repartition_line_ids for tax in created), env['account.tax.repartition.line'])  # noqa: F821
    line_local = {line_id: i + 1 for i, line_id in enumerate(sorted(all_lines.ids))}
    CURRENCY_LOCAL_ID.clear()  # noqa: F821
    CURRENCY_LOCAL_ID[currency.name] = 1  # noqa: F821
    currency_local = {currency.id: 1}

    base_lines, line_inputs = [], []
    for i, line in enumerate(lines):
        taxes = Tax.browse([created[j].id for j in line['passed']])  # noqa: F821
        product = PRODUCTS[line['product']]  # noqa: F821
        base_lines.append(Tax._prepare_base_line_for_taxes_computation(  # noqa: F821
            None, id=i, rate=1.0, currency_id=currency, quantity=line['quantity'], price_unit=line['priceUnit'],
            discount=line['discount'], tax_ids=taxes, is_refund=line['isRefund'], product_id=product or env['product.product'],  # noqa: F821
            partner_id=PARTNERS[line['partner']] if line['partner'] else env['res.partner'],  # noqa: F821
            account_id=ACCOUNTS[line['account']] if line['account'] else env['account.account'],  # noqa: F821
            analytic_distribution=odoo_distribution(line['analytic'])))
        line_inputs.append({
            'id': i, 'priceUnit': line['priceUnit'], 'quantity': line['quantity'], 'discount': line['discount'],
            'isRefund': line['isRefund'], 'partnerId': line['partner'], 'accountId': line['account'],
            'analyticDistribution': line['analytic'],
            'productTagIds': [tag.name for tag in product.account_tag_ids] if product else [],
            'taxes': [tax_with_lines(created[j], local, line_local) for j in line['passed']],
        })
    output = {}
    try:
        Tax._add_tax_details_in_base_lines(base_lines, company)  # noqa: F821
        Tax._round_base_lines_tax_details(base_lines, company)  # noqa: F821
        Tax._add_accounting_data_in_base_lines_tax_details(base_lines, company, include_caba_tags=include_caba_tags)  # noqa: F821
        output_lines = []
        for base_line in base_lines:
            out = line_output(base_line, local)  # noqa: F821
            out['taxTagIds'] = [TAG_SYMBOL[i] for i in base_line['tax_tag_ids'].ids]
            for tax_data, data_out in zip(base_line['tax_details']['taxes_data'], out['taxesData']):
                data_out['taxRepsData'] = [{
                    'taxRepartitionLineId': line_local[rep_data['tax_rep'].id],
                    'taxAmountCurrency': rep_data['tax_amount_currency'],
                    'taxAmount': rep_data['tax_amount'],
                    'account': ACCOUNT_SYMBOL[rep_data['account'].id] if rep_data['account'] else None,
                    'taxes': [local[t.id] for t in rep_data['taxes']],
                    'taxTags': [TAG_SYMBOL[i] for i in rep_data['tax_tags'].ids],
                    'groupingKey': key_output(rep_data['grouping_key'], local, line_local, currency_local),
                } for rep_data in tax_data['tax_reps_data']]
            output_lines.append(out)
        output['lines'] = output_lines

        def first_rep(base_line, tax_data):
            return tax_data['tax_reps_data'][0]['grouping_key'] if tax_data and tax_data['tax_reps_data'] else None

        def last_rep(base_line, tax_data):
            return tax_data['tax_reps_data'][-1]['grouping_key'] if tax_data and tax_data['tax_reps_data'] else None

        output['aggregated'] = {}
        for label, function in (('first', first_rep), ('last', last_rep)):
            per_line = Tax._aggregate_base_lines_tax_details(base_lines, function)  # noqa: F821
            values = Tax._aggregate_base_lines_aggregated_values(per_line)  # noqa: F821
            output['aggregated'][label] = aggregated_output(values, local, line_local, currency_local)
    except Exception as error:  # noqa: BLE001  (an Odoo error is part of the expected behavior)
        output = {'error': type(error).__name__}
    return {
        'name': name,
        'input': {
            'currency': currency_input(currency),  # noqa: F821
            'company': {'currency': currency_input(currency), 'taxCalculationRoundingMethod': rounding_method},  # noqa: F821
            'companyPriceInclude': company_price_include,
            'includeCabaTags': include_caba_tags,
            'lines': line_inputs,
        },
        'output': output,
    }


def gen_aggregate_line(tops, plain):
    main = tops[:]
    rng.shuffle(main)  # noqa: F821
    passed = main if rng.random() < 0.6 else rng.sample(tops, rng.randint(0, len(tops)))  # noqa: F821
    return {
        'priceUnit': gen_price_unit(),  # noqa: F821
        'quantity': gen_quantity() if not plain else rng.choice([1.0, 1.0, 2.0, 3.0]),  # noqa: F821
        'discount': rng.choice(DISCOUNTS),  # noqa: F821
        'isRefund': rng.random() < 0.25,  # noqa: F821
        'passed': passed,
        'partner': rng.choice([None, 'partner_1', 'partner_2', 'partner_3']),  # noqa: F821
        'account': rng.choice([None, None, 'acc_income', 'acc_expense', 'acc_tax_payable']),  # noqa: F821
        'analytic': rng.choice(DISTRIBUTIONS),  # noqa: F821
        'product': rng.choice([0, 0, 0, 1, 2, 3, 4]),  # noqa: F821
    }


def gen_aggregate_case(n):
    specs = gen_specs_with_lines(3, 0.3, 0.3, 0.3, 0.1, 0.7, 0.7, 0.4)  # noqa: F821
    tops = top_level(specs)  # noqa: F821
    lines = [gen_aggregate_line(tops, False) for _ in range(rng.choice([1, 2, 2, 3]))]  # noqa: F821
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),  # noqa: F821
        'rounding_method': rng.choice(['round_per_line', 'round_globally']),  # noqa: F821
        'include_caba_tags': rng.random() < 0.4,  # noqa: F821
        'company_price_include': rng.choice([INC, EXC]),  # noqa: F821
    }
    return run_aggregate_case(f'aggregate-{n:03d}', specs, lines, **kwargs)


def pinned_line(price_unit, passed=(0,), **extra):
    return {'priceUnit': price_unit, 'quantity': 1.0, 'discount': 0.0, 'isRefund': False, 'passed': list(passed),
            'partner': None, 'account': None, 'analytic': None, 'product': 0, **extra}


REVERSE = {side: [rep_line('base', 100.0), rep_line('tax', 100.0, 'acc_tax_payable'), rep_line('tax', -100.0, 'acc_tax_receivable')] for side in ('invoice', 'refund')}
PLAIN = {side: [rep_line('base', 100.0), rep_line('tax', 100.0, 'acc_tax_payable', ['tag_01'])] for side in ('invoice', 'refund')}
SPLIT = {side: [rep_line('base', 100.0), rep_line('tax', 40.0, 'acc_tax_payable'), rep_line('tax', 60.0, None)] for side in ('invoice', 'refund')}
PINNED = [
    # test_include_base_amount_in_aggregate_base_line_tax_details, with real repartition lines.
    ([{**spec('percent', 20.0, -1, None, True, True), 'reps': PLAIN}, {**spec('percent', 18.0, 1, None, True, False), 'reps': PLAIN}],
     [pinned_line(2000.0, (0, 1), quantity=5.0, discount=20.0)], {}),
    ([{**spec('percent', 21.0, 1, None, True, False), 'reps': REVERSE}], [pinned_line(100.0)], {}),
    ([{**spec('percent', 21.0, 1, None, True, False), 'reps': REVERSE}], [pinned_line(100.0, partner='partner_1', account='acc_income', analytic={'ana_1': 100.0})], {'rounding_method': 'round_per_line'}),
    ([{**spec('percent', 10.0, 1, None, True, False), 'reps': SPLIT}], [pinned_line(0.1), pinned_line(0.15, partner='partner_2')], {}),
    ([{**spec('percent', 10.0, 1, None, True, False), 'reps': SPLIT, 'analytic': True}], [pinned_line(100.0, analytic={'ana_1': 60.0, 'ana_2': 40.0}, account='acc_expense')], {}),
    ([{**spec('percent', 10.0, 1, None, True, False), 'reps': PLAIN, 'exigibility': 'on_payment', 'transition': 'acc_tax_receivable'}], [pinned_line(100.0, account='acc_income')], {}),
    ([{**spec('percent', 10.0, 1, None, True, False), 'reps': PLAIN, 'exigibility': 'on_payment', 'transition': 'acc_tax_receivable'}], [pinned_line(100.0)], {'include_caba_tags': True}),
    ([{**spec('percent', 10.0, 1, None, True, False), 'reps': PLAIN}], [pinned_line(100.0, passed=()), pinned_line(50.0)], {}),
]

cases = []
for n, (specs, lines, kwargs) in enumerate(PINNED):
    cases.append(run_aggregate_case(f'aggregate-{n:03d}', specs, lines, **kwargs))
for n in range(len(PINNED), meta['cases']):
    cases.append(gen_aggregate_case(n))

env.cr.rollback()  # noqa: F821  (nothing is persisted)
sys.stdout.write(json.dumps({
    'version': AGGREGATE_VERSION,
    'kind': 'document',
    'scope': 'aggregate',
    'oracle': {
        'odoo': '20',
        'commit': meta['odooCommit'],  # noqa: F821
        'modules': modules,  # noqa: F821
        'demoData': False,
        'database': 'empty database, account installed, rolled back after capture',
        'dockerImageId': meta['imageId'],  # noqa: F821
        'imageInputsSha256': meta['imageInputsSha256'],  # noqa: F821
        'pythonBaseImageDigest': meta['pythonBaseDigest'],  # noqa: F821
        'postgresImage': meta['postgresImage'],  # noqa: F821
        'call': '_add_tax_details_in_base_lines, _round_base_lines_tax_details, _add_accounting_data_in_base_lines_tax_details'
                '(include_caba_tags=...), then _aggregate_base_lines_tax_details and _aggregate_base_lines_aggregated_values '
                'grouped by the accounting grouping key of the first, and of the last, repartition line of each tax data',
    },
    'generator': {'name': GENERATOR, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},  # noqa: F821
    'cases': cases,
}, indent=1, allow_nan=False) + '\n')
