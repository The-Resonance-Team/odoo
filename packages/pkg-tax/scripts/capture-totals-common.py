# Shared prelude of the `tax-totals` and `cash-rounding` scopes (after capture-document-generators.py, before
# capture-<scope>.py).
#
# Builds a document like `run_document`, with tax groups and optional cash rounding, then calls
# `_get_tax_totals_summary` (account/models/account_tax.py:2771-3060) on the rounded base lines and records
# the whole summary with Odoo's own keys (the TypeScript comparator maps them to camelCase) together with
# the tax details of every line. Odoo ids are recorded as local ids: taxes and tax groups 1..n in creation
# order, which is the (sequence, id) tie-break order.
GROUP_SEQUENCES = [1, 1, 2, 3, 5, 10, -2]
PRECEDING = [None, None, None, 'Subtotal A', 'Subtotal B', 'Subtotal A', 'Untaxed Amount']
POS_LABELS = [None, None, 'LBL', 'T']
TOTALS_CALL = ('account.tax._add_tax_details_in_base_lines + _round_base_lines_tax_details with the company rounding '
               'method, then account.tax._get_tax_totals_summary(base_lines, currency, company, cash_rounding); '
               'rate = res.currency.rate of the document currency read after the company currency is set')


def gen_group_specs():
    """1 to 4 tax groups; `group_of[i]` (see `gen_group_of`) says which one a tax belongs to."""
    return [{
        'name': f'group-{k + 1}',
        'sequence': rng.choice(GROUP_SEQUENCES),
        'precedingSubtotal': rng.choice(PRECEDING),
        'posReceiptLabel': rng.choice(POS_LABELS),
    } for k in range(rng.choice([1, 1, 2, 2, 3, 4]))]


def gen_group_of(specs, group_specs):
    return [rng.randrange(len(group_specs)) for _ in specs]


def create_tax_groups(name, group_specs):
    groups = []
    for k, group_spec in enumerate(group_specs):
        groups.append(env['account.tax.group'].create({  # noqa: F821
            'name': f'{name}-{group_spec["name"]}',
            'sequence': group_spec['sequence'],
            'preceding_subtotal': group_spec['precedingSubtotal'] or False,
            'pos_receipt_label': group_spec['posReceiptLabel'] or False,
        }))
    return groups


def group_input(group, local_group):
    return {
        'id': local_group[group.id],
        'name': group.name,
        'sequence': group.sequence,
        'precedingSubtotal': group.preceding_subtotal or None,
        'posReceiptLabel': group.pos_receipt_label or None,
    }


def tax_input_with_group(tax, local, local_group):
    """`tax_input` plus the tax group of each leaf (a group tax's children carry theirs)."""
    entry = tax_input(tax, local)
    if tax.amount_type == 'group':
        for child_entry, child in zip(entry['children'], tax.children_tax_ids):
            child_entry['taxGroup'] = group_input(child.tax_group_id, local_group)
    else:
        entry['taxGroup'] = group_input(tax.tax_group_id, local_group)
    return entry


def summary_output(summary, local, local_group, currency, company_currency):
    """The summary as Odoo returns it, with the ids of taxes, tax groups and currencies made local."""
    out = dict(summary)
    out['currency_id'] = CURRENCY_LOCAL_ID[currency.name]
    out['company_currency_id'] = CURRENCY_LOCAL_ID[company_currency.name]
    out['subtotals'] = []
    for subtotal in summary['subtotals']:
        entry = dict(subtotal)
        entry['tax_groups'] = [{
            **group,
            'id': local_group[group['id']],
            'involved_tax_ids': [local[i] for i in group['involved_tax_ids']],
        } for group in subtotal['tax_groups']]
        out['subtotals'].append(entry)
    return out


def run_totals(name, specs, group_specs, group_of, lines, document_currency, company_currency, rounding_method,
               company_price_include='tax_excluded', document_tax_mode=None, special_mode=False, cash_rounding=None):
    """One document with tax groups, passed to `_get_tax_totals_summary`. `lines` are `L(...)` dicts, optionally
    with `specialType` ('cash_rounding'); `cash_rounding` is None or a dict with `rounding`, `strategy` and
    `roundingMethod`. An exception raised by Odoo is recorded as `output.error` (the exception class name)."""
    company.currency_id = company_currency
    company.tax_calculation_rounding_method = rounding_method
    created = create_taxes(name, specs, company_price_include)
    groups = create_tax_groups(name, group_specs)
    for tax, k in zip(created, group_of):
        tax.tax_group_id = groups[k]
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    local_group = {group.id: i + 1 for i, group in enumerate(groups)}
    env.invalidate_all()  # noqa: F821
    rate = document_currency.rate
    cash_record = None
    if cash_rounding:
        cash_record = env['account.cash.rounding'].create({  # noqa: F821
            'name': f'{name}-cash-rounding',
            'rounding': cash_rounding['rounding'],
            'strategy': cash_rounding['strategy'],
            'rounding_method': cash_rounding['roundingMethod'],
        })
    extra_line_values = {'special_mode': special_mode, 'document_tax_mode': document_tax_mode}

    base_lines, line_inputs = [], []
    for i, line in enumerate(lines):
        taxes = Tax.browse([created[j].id for j in line['passed']])
        special_type = line.get('specialType') or False
        base_lines.append(Tax._prepare_base_line_for_taxes_computation(
            None, id=i, rate=rate, currency_id=document_currency, quantity=line['quantity'],
            price_unit=line['priceUnit'], discount=line['discount'], tax_ids=taxes,
            is_refund=line['isRefund'], special_type=special_type, **extra_line_values))
        line_inputs.append({
            'id': i,
            'priceUnit': line['priceUnit'],
            'quantity': line['quantity'],
            'discount': line['discount'],
            'isRefund': line['isRefund'],
            'specialType': special_type,
            'taxes': [tax_input_with_group(created[j], local, local_group) for j in line['passed']],
        })
    output = {}
    try:
        Tax._add_tax_details_in_base_lines(base_lines, company)
        Tax._round_base_lines_tax_details(base_lines, company)
        output['lines'] = [line_output(base_line, local) for base_line in base_lines]
        summary = Tax._get_tax_totals_summary(base_lines, document_currency, company, cash_record)
        output['summary'] = summary_output(summary, local, local_group, document_currency, company_currency)
    except Exception as error:  # noqa: BLE001  (an Odoo error is part of the expected behavior)
        output = {'error': type(error).__name__}
    return {
        'name': name,
        'input': {
            'currency': currency_input(document_currency),
            'company': {'currency': currency_input(company_currency), 'taxCalculationRoundingMethod': rounding_method},
            'companyPriceInclude': company_price_include,
            'documentTaxMode': document_tax_mode,
            'specialMode': special_mode,
            'rate': rate,
            'computeAll': False,
            'cashRounding': None if not cash_rounding else {
                'rounding': cash_record.rounding, 'strategy': cash_record.strategy,
                'roundingMethod': cash_record.rounding_method},
            'lines': line_inputs,
        },
        'output': output,
    }


def gen_totals_kwargs():
    return {
        'rounding_method': rng.choice(['round_globally', 'round_globally', 'round_globally', 'round_per_line']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice([False, False, False, 'total_excluded', 'total_included']),
    }


def gen_currencies():
    """The document and company currencies of a random case: a built-in currency alone, a created currency alone,
    or created currencies with their own rate rows (see `setup_currencies`)."""
    kind = rng.random()
    if kind < 0.3:
        currency = CURRENCIES[rng.choice(BUILTIN)]
        CURRENCY_LOCAL_ID.clear()
        CURRENCY_LOCAL_ID[currency.name] = 1
        return currency, currency
    if kind < 0.45:
        return setup_currencies(rng.choice(ROUNDINGS), 'same', gen_rate() if rng.random() < 0.9 else None, None)
    document_rounding = rng.choice(ROUNDINGS)
    company_kind = rng.choice([*BUILTIN, *BUILTIN, rng.choice(ROUNDINGS), rng.choice(ROUNDINGS)])
    document_rate = gen_rate() if rng.random() < 0.9 else None
    company_rate = gen_rate() if rng.random() < 0.7 else None
    return setup_currencies(document_rounding, company_kind, document_rate, company_rate)
