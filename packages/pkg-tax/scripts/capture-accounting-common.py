# Shared prelude of the accounting scopes (repartition, reverse-charge, tags), piped after capture-common.py
# (it uses `rng`, `spec`, `group`, `create`-style helpers, the generators and the constants defined there).
#
# Calls `account.tax.compute_all` (account/models/account_tax.py:4872-4989) on real taxes that have repartition
# lines, accounts and tags, and records every number and id it returns: one entry of `taxes` per repartition
# line, `base_tags` and `total_void`. Accounts and tags are created once in the disposable database. Their
# names are the symbolic ids of the vectors (acc_tax_payable, tag_01, ptag_01, ...), so a recapture is byte
# identical whatever the database ids are. Tax, repartition line and tax group ids are local integers
# (creation order). Nothing is committed: the transaction is rolled back.
ACCOUNTING_VERSION = 4
# The cash-basis and aggregate scopes set it: the taxes then record `analytic`, `taxExigibility` and
# `cashBasisTransitionAccountId`, and the cases record `includeCabaTags`. Off, the other scopes' files stay as they are.
EXTRA_TAX_FIELDS = False

company_currency = company.currency_id  # noqa: F821
if company_currency.name != 'USD' or company_currency.rounding != 0.01:
    sys.exit(f'refusing to capture: the company currency is {company_currency.name}, expected USD')

ACCOUNTS = {
    account.name: account
    for account in env['account.account'].create([  # noqa: F821
        {'code': '990001', 'name': 'acc_tax_payable', 'account_type': 'liability_current'},
        {'code': '990002', 'name': 'acc_tax_receivable', 'account_type': 'asset_current'},
        {'code': '990003', 'name': 'acc_expense', 'account_type': 'expense'},
        {'code': '990004', 'name': 'acc_income', 'account_type': 'income'},
    ])
}
# One tag per create call: database ids, and so the order Odoo reads `tag_ids` in, follow the name order.
TAGS = [env['account.account.tag'].create({'name': f'tag_{n:02d}', 'applicability': 'taxes'}) for n in range(1, 13)]  # noqa: F821
PRODUCT_TAGS = [env['account.account.tag'].create({'name': f'ptag_{n:02d}', 'applicability': 'products'}) for n in range(1, 5)]  # noqa: F821
PRODUCTS = [None] + [
    env['product.product'].create({'name': f'product_{n}', 'account_tag_ids': [Command.set([PRODUCT_TAGS[i].id for i in tag_indices])]})  # noqa: F821
    for n, tag_indices in enumerate([[], [0], [0, 1], [1, 2, 3]], start=1)
]
# Database ids of different models overlap, so accounts and tags have their own maps.
ACCOUNT_SYMBOL = {account.id: account.name for account in ACCOUNTS.values()}
TAG_SYMBOL = {tag.id: tag.name for tag in [*TAGS, *PRODUCT_TAGS]}


def rep_line(repartition_type, percent, account=None, tags=(), sequence=None):
    return {'type': repartition_type, 'percent': percent, 'account': account, 'tags': list(tags), 'sequence': sequence}


def create_taxes_with_lines(name, specs, company_price_include):
    """Like `create_taxes`, with `spec['reps'] = {'invoice': [rep_line...], 'refund': [rep_line...]}`."""
    company.account_price_include = company_price_include  # noqa: F821
    created = []
    for i, spec_ in enumerate(specs):
        values = {
            'name': f'{name}-tax{i + 1}',
            'amount_type': spec_['amountType'],
            'type_tax_use': 'sale',
            'sequence': spec_['sequence'],
            'include_base_amount': spec_['includeBaseAmount'],
        }
        if spec_['amountType'] == 'group':
            values['children_tax_ids'] = [Command.set([created[j].id for j in spec_['children']])]
        else:
            values.update({
                'amount': spec_['amount'],
                'price_include_override': spec_['priceIncludeOverride'] or False,
                'is_base_affected': spec_['isBaseAffected'],
            })
            if 'exigibility' in spec_:
                values['tax_exigibility'] = spec_['exigibility']
                values['cash_basis_transition_account_id'] = ACCOUNTS[spec_['transition']].id if spec_['transition'] else False
            if spec_.get('analytic'):
                values['analytic'] = True
            for document_type in ('invoice', 'refund'):
                values[f'{document_type}_repartition_line_ids'] = [Command.create({
                    'document_type': document_type,
                    'repartition_type': line['type'],
                    'factor_percent': line['percent'],
                    'account_id': ACCOUNTS[line['account']].id if line['account'] else False,
                    'tag_ids': [Command.set([TAGS[int(tag[4:]) - 1].id for tag in line['tags']])],
                    **({'sequence': line['sequence']} if line['sequence'] is not None else {}),
                }) for line in spec_['reps'][document_type]]
        created.append(Tax.create(values))  # noqa: F821
    # Right after `create`, a one2many holds its ids in the order of the commands. A tax read from the
    # database has its repartition lines in `_order` (document_type, repartition_type, sequence, id), which is
    # what `compute_all` sees in production: flush and drop the cache so the lines are read back.
    env.flush_all()  # noqa: F821
    env.invalidate_all()  # noqa: F821
    return [Tax.browse(tax.id) for tax in created]  # noqa: F821


def leaf_with_lines(tax, local, line_local):
    entry = leaf_input(tax, local)  # noqa: F821
    entry['repartitionLines'] = [{
        'id': line_local[line.id],
        'factorPercent': line.factor_percent,
        'repartitionType': line.repartition_type,
        'documentType': line.document_type,
        'accountId': line.account_id.name or None,
        'tagIds': [tag.name for tag in line.tag_ids],
        'useInTaxClosing': bool(line.use_in_tax_closing),
        'sequence': line.sequence,
    } for line in tax.invoice_repartition_line_ids + tax.refund_repartition_line_ids]
    if EXTRA_TAX_FIELDS:
        entry['analytic'] = bool(tax.analytic)
        entry['taxExigibility'] = tax.tax_exigibility
        entry['cashBasisTransitionAccountId'] = tax.cash_basis_transition_account_id.name or None
    return entry


def tax_with_lines(tax, local, line_local):
    if tax.amount_type == 'group':
        entry = tax_input(tax, local)  # noqa: F821
        entry['children'] = [leaf_with_lines(child, local, line_local) for child in tax.children_tax_ids]
        return entry
    return leaf_with_lines(tax, local, line_local)


def run_accounting_case(name, specs, price_unit, quantity, currency_name='USD', rounding_method='round_per_line',
                        is_refund=False, product_index=0, company_price_include='tax_excluded',
                        document_tax_mode=None, special_mode=False, extra_passed=(), include_caba_tags=False):
    currency = CURRENCIES[currency_name]  # noqa: F821
    company.tax_calculation_rounding_method = rounding_method  # noqa: F821
    created = create_taxes_with_lines(name, specs, company_price_include)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    lines = sum((tax.invoice_repartition_line_ids + tax.refund_repartition_line_ids for tax in created), env['account.tax.repartition.line'])  # noqa: F821
    line_local = {line_id: i + 1 for i, line_id in enumerate(sorted(lines.ids))}
    children = {j for spec_ in specs for j in spec_.get('children', [])}
    passed = [i for i in range(len(created)) if i not in children] + list(extra_passed)
    order = list(range(len(passed)))
    rng.shuffle(order)  # noqa: F821
    passed = [passed[i] for i in order]

    product = PRODUCTS[product_index]
    taxes = Tax.browse([created[i].id for i in passed])  # noqa: F821
    ctx = {}
    if special_mode == 'total_included':
        ctx['force_price_include'] = True
    elif special_mode == 'total_excluded':
        ctx['force_price_include'] = False
    result = taxes.with_context(**ctx).compute_all(
        price_unit, currency=currency, quantity=quantity, product=product, is_refund=is_refund,
        rounding_method=rounding_method, document_tax_mode=document_tax_mode, include_caba_tags=include_caba_tags)
    case = {
        'name': name,
        'input': {
            'taxes': [tax_with_lines(created[i], local, line_local) for i in passed],
            'baseLine': {'priceUnit': price_unit, 'quantity': quantity},
            'currency': {'name': currency.name, 'rounding': currency.rounding},
            'companyCurrency': {'name': company_currency.name, 'rounding': company_currency.rounding},
            'roundingMethod': rounding_method,
            'isRefund': is_refund,
            'productTagIds': [tag.name for tag in product.account_tag_ids] if product else [],
            'companyPriceInclude': company_price_include,
            'documentTaxMode': document_tax_mode,
            'specialMode': special_mode,
        },
        'output': {
            'totalExcluded': result['total_excluded'],
            'totalIncluded': result['total_included'],
            'totalVoid': result['total_void'],
            'baseTags': [TAG_SYMBOL[i] for i in result['base_tags']],
            'taxes': [{
                'id': local[t['id']],
                'amount': t['amount'],
                'base': t['base'],
                'priceInclude': t['price_include'],
                'group': local.get(t['group'].id, 0) if t['group'] else 0,
                'accountId': ACCOUNT_SYMBOL[t['account_id']] if t['account_id'] else None,
                'taxRepartitionLineId': line_local[t['tax_repartition_line_id']],
                'useInTaxClosing': t['use_in_tax_closing'],
                'isReverseCharge': t['is_reverse_charge'],
                'tagIds': [TAG_SYMBOL[i] for i in t['tag_ids']],
                'taxIds': [local[i] for i in t['tax_ids']],
                **({'taxExigibility': t['tax_exigibility']} if EXTRA_TAX_FIELDS else {}),
            } for t in result['taxes']],
        },
    }
    if EXTRA_TAX_FIELDS:
        case['input']['includeCabaTags'] = include_caba_tags
    return case


# --- generators -------------------------------------------------------------------------------------------

# Splits of the positive tax lines: Odoo requires them to add up to 100 (two digits), the negative ones to -100.
SPLITS = [[40.0, 60.0], [33.33, 66.67], [50.0, 50.0], [0.0, 100.0], [100.0, 0.0], [25.0, 25.0, 50.0],
          [10.0, 20.0, 30.0, 40.0], [99.99, 0.01], [12.5, 87.5], [60.0, 40.0]]
NEGATIVE_SPLITS = [[-100.0], [-100.0], [-50.0, -50.0], [-33.33, -66.67]]


def gen_shape(p_split, p_reverse):
    """The (type, percent, sequence) of the lines, in creation order: the invoice and the refund share it
    (Odoo requires the same lines, in the same order, on both sides)."""
    percents = rng.choice(SPLITS) if rng.random() < p_split else [100.0]  # noqa: F821
    if rng.random() < p_reverse:  # noqa: F821
        percents = percents + rng.choice(NEGATIVE_SPLITS)  # noqa: F821
    shape = [('tax', p) for p in percents] + [('base', 100.0)]
    rng.shuffle(shape)  # noqa: F821
    with_sequences = rng.random() < 0.2  # noqa: F821
    return [(t, p, rng.choice([1, 1, 2, 3]) if with_sequences else None) for t, p in shape]  # noqa: F821


def gen_side(shape, tag_rate, account_rate):
    lines = []
    for repartition_type, percent, sequence in shape:
        tags = sorted(rng.sample(range(1, len(TAGS) + 1), rng.choice([0, 1, 1, 2, 3]))) if rng.random() < tag_rate else []  # noqa: F821
        account = rng.choice(list(ACCOUNTS)) if repartition_type == 'tax' and rng.random() < account_rate else None  # noqa: F821
        lines.append(rep_line(repartition_type, percent, account, [f'tag_{i:02d}' for i in tags], sequence))
    return lines


def gen_specs_with_lines(max_taxes, p_split, p_reverse, p_include_base, p_group, tag_rate, account_rate, p_caba=0.0):
    specs = []
    for _ in range(rng.randint(1, max_taxes)):  # noqa: F821
        amount_type = rng.choice(['percent', 'percent', 'percent', 'division', 'fixed'])  # noqa: F821
        leaf = spec(amount_type, gen_amount(amount_type), rng.choice([1, 1, 2, 3, 5]),  # noqa: F821
                    rng.choice([None, None, INC, EXC]), rng.choice([True, True, False]), rng.random() < p_include_base)  # noqa: F821
        shape = gen_shape(p_split, p_reverse)
        leaf['reps'] = {'invoice': gen_side(shape, tag_rate, account_rate), 'refund': gen_side(shape, tag_rate, account_rate)}
        if p_caba:
            leaf['exigibility'] = 'on_payment' if rng.random() < p_caba else 'on_invoice'  # noqa: F821
            leaf['transition'] = rng.choice([None, 'acc_tax_payable', 'acc_tax_receivable', 'acc_tax_payable'])  # noqa: F821
            leaf['analytic'] = rng.random() < 0.3  # noqa: F821
        specs.append(leaf)
    if len(specs) >= 2 and rng.random() < p_group:  # noqa: F821
        specs.append(group([0, 1], rng.choice([1, 2, 5])))  # noqa: F821
    return specs


def gen_accounting_case(n, prefix, max_taxes, p_split, p_reverse, p_include_base, p_group, tag_rate, account_rate, p_caba=0.0):
    specs = gen_specs_with_lines(max_taxes, p_split, p_reverse, p_include_base, p_group, tag_rate, account_rate, p_caba)
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),  # noqa: F821
        'rounding_method': rng.choice(['round_per_line', 'round_globally']),  # noqa: F821
        'is_refund': rng.random() < 0.4,  # noqa: F821
        'product_index': rng.choice([0, 0, 0, 1, 2, 3, 4]),  # noqa: F821
        'company_price_include': rng.choice([INC, EXC]),  # noqa: F821
        'document_tax_mode': rng.choice([None, None, INC, EXC]),  # noqa: F821
        'special_mode': rng.choice([False, False, False, 'total_excluded', 'total_included']),  # noqa: F821
    }
    if p_caba:
        kwargs['include_caba_tags'] = rng.random() < 0.4  # noqa: F821
    return run_accounting_case(f'{prefix}-{n:03d}', specs, gen_price(), gen_quantity(), **kwargs)  # noqa: F821


def write_accounting_doc(scope, generator, cases):
    env.cr.rollback()  # noqa: F821  (nothing is persisted)
    doc = {
        'version': ACCOUNTING_VERSION,
        'kind': 'accounting',
        'scope': scope,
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
            'call': 'account.tax.compute_all(price_unit, currency=currency, quantity=quantity, product=product, '
                    'is_refund=is_refund, rounding_method=rounding_method, document_tax_mode=document_tax_mode), '
                    'with_context(force_price_include=...) for the special modes, on taxes with repartition lines'
                    + (' (the cash-basis scope also passes include_caba_tags)' if EXTRA_TAX_FIELDS else ''),
        },
        'generator': {'name': generator, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},  # noqa: F821
        'cases': cases,
    }
    sys.stdout.write(json.dumps(doc, indent=1, allow_nan=False) + '\n')
