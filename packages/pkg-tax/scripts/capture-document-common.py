# Shared prelude of the document scopes (after capture-common.py, before capture-<scope>.py).
#
# Builds a document of base lines, calls `_add_tax_details_in_base_lines` and `_round_base_lines_tax_details`
# (account/models/account_tax.py:1809-1822, 2229-2339) on real tax records with the company's rounding
# method, and records every number of the base lines' tax details. A single-line document without
# discount and refund flag is also passed to `compute_all`. Nothing is committed: the transaction is
# rolled back.
DOCUMENT_VERSION = 3

# Local ids of the currencies, in the vector file: the document currency is also the company currency.
CURRENCY_LOCAL_ID = {'USD': 1, 'JPY': 2, 'KWD': 3}


def currency_input(currency):
    # `res.currency.decimal_places` (res_currency.py:243-247).
    return {
        'id': CURRENCY_LOCAL_ID[currency.name],
        'name': currency.name,
        'rounding': currency.rounding,
        'decimalPlaces': currency.decimal_places,
    }


def tax_data_output(tax_data, local):
    def ids(records):
        return [local[t.id] for t in records]

    return {
        'taxId': local[tax_data['tax'].id],
        'taxes': ids(tax_data['taxes']),
        'groupTaxId': local[tax_data['group'].id] if tax_data['group'] else None,
        'batch': ids(tax_data['batch']),
        'priceInclude': tax_data['price_include'],
        'originalPriceInclude': tax_data['original_price_include'],
        'isReverseCharge': tax_data['is_reverse_charge'],
        'rawTaxAmountCurrency': tax_data['raw_tax_amount_currency'],
        'rawTaxAmount': tax_data['raw_tax_amount'],
        'rawBaseAmountCurrency': tax_data['raw_base_amount_currency'],
        'rawBaseAmount': tax_data['raw_base_amount'],
        'taxAmountCurrency': tax_data['tax_amount_currency'],
        'taxAmount': tax_data['tax_amount'],
        'baseAmountCurrency': tax_data['base_amount_currency'],
        'baseAmount': tax_data['base_amount'],
    }


def line_output(base_line, local):
    details = base_line['tax_details']
    out = {key: details[snake] for key, snake in (
        ('rawTotalExcludedCurrency', 'raw_total_excluded_currency'),
        ('rawTotalExcluded', 'raw_total_excluded'),
        ('rawTotalIncludedCurrency', 'raw_total_included_currency'),
        ('rawTotalIncluded', 'raw_total_included'),
        ('totalExcludedCurrency', 'total_excluded_currency'),
        ('totalExcluded', 'total_excluded'),
        ('totalIncludedCurrency', 'total_included_currency'),
        ('totalIncluded', 'total_included'),
        ('deltaTotalExcludedCurrency', 'delta_total_excluded_currency'),
        ('deltaTotalExcluded', 'delta_total_excluded'),
    )}
    out['taxesData'] = [tax_data_output(tax_data, local) for tax_data in details['taxes_data']]
    return out


def compute_all_output(result, local):
    return {
        'totalExcluded': result['total_excluded'],
        'totalIncluded': result['total_included'],
        'totalVoid': result['total_void'],
        'taxes': [{
            'id': local[t['id']],
            'sequence': t['sequence'],
            'amount': t['amount'],
            'base': t['base'],
            'priceInclude': t['price_include'],
            'group': local.get(t['group'].id, 0) if t['group'] else 0,
        } for t in result['taxes']],
    }


def run_document(name, specs, lines, currency_name='USD', rounding_method='round_globally',
                 company_price_include='tax_excluded', document_tax_mode=None, special_mode=False,
                 with_compute_all=False, company_currency_name=None, read_rate=False):
    """Create the taxes of `specs`, build one base line per entry of `lines` and return the case document.

    A line is a dict with `priceUnit`, `quantity`, `discount`, `isRefund` and `passed`: the indices of the
    specs passed as `tax_ids`, in that order (groups are passed, their children are not). The document
    currency is also the company currency (unless `company_currency_name` is given) and the rate is 1.0,
    as `init_document` defaults. With `read_rate` the rate is the effective rate Odoo computes for the
    document currency against the company currency (`res.currency.rate` rows, `_compute_current_rate`),
    read back after the company currency is set. An exception raised by Odoo is recorded as `output.error`
    (the exception class name)."""
    currency = CURRENCIES[currency_name]
    company_currency = CURRENCIES[company_currency_name] if company_currency_name else currency
    company.currency_id = company_currency
    company.tax_calculation_rounding_method = rounding_method
    created = create_taxes(name, specs, company_price_include)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    rate = 1.0
    if read_rate:
        env.invalidate_all()  # noqa: F821
        rate = currency.rate
    extra_line_values = {'special_mode': special_mode, 'document_tax_mode': document_tax_mode}

    base_lines, line_inputs = [], []
    for i, line in enumerate(lines):
        taxes = Tax.browse([created[j].id for j in line['passed']])
        base_lines.append(Tax._prepare_base_line_for_taxes_computation(
            None, id=i, rate=rate, currency_id=currency, quantity=line['quantity'],
            price_unit=line['priceUnit'], discount=line['discount'], tax_ids=taxes,
            is_refund=line['isRefund'], **extra_line_values))
        line_inputs.append({
            'id': i,
            'priceUnit': line['priceUnit'],
            'quantity': line['quantity'],
            'discount': line['discount'],
            'isRefund': line['isRefund'],
            'taxes': [tax_input(created[j], local) for j in line['passed']],
        })
    output = {}
    try:
        Tax._add_tax_details_in_base_lines(base_lines, company)
        Tax._round_base_lines_tax_details(base_lines, company)
        output['lines'] = [line_output(base_line, local) for base_line in base_lines]
        if with_compute_all:
            line = lines[0]
            ctx = {}
            if special_mode == 'total_included':
                ctx['force_price_include'] = True
            elif special_mode == 'total_excluded':
                ctx['force_price_include'] = False
            result = base_lines[0]['tax_ids'].with_context(**ctx).compute_all(
                line['priceUnit'], currency=currency, quantity=line['quantity'], document_tax_mode=document_tax_mode)
            output['computeAll'] = compute_all_output(result, local)
    except Exception as error:  # noqa: BLE001  (an Odoo error is part of the expected behavior)
        output = {'error': type(error).__name__}
    return {
        'name': name,
        'input': {
            'currency': currency_input(currency),
            'company': {'currency': currency_input(company_currency), 'taxCalculationRoundingMethod': rounding_method},
            'companyPriceInclude': company_price_include,
            'documentTaxMode': document_tax_mode,
            'specialMode': special_mode,
            'rate': rate,
            'computeAll': with_compute_all,
            'lines': line_inputs,
        },
        'output': output,
    }


def write_document_doc(scope, generator, cases, call):
    env.cr.rollback()  # noqa: F821  (nothing is persisted)
    doc = {
        'version': DOCUMENT_VERSION,
        'kind': 'document',
        'scope': scope,
        'oracle': {
            'odoo': '20',
            'commit': meta['odooCommit'],
            'modules': modules,
            'demoData': False,
            'database': 'empty database, account installed, rolled back after capture',
            'dockerImageId': meta['imageId'],
            'imageInputsSha256': meta['imageInputsSha256'],
            'pythonBaseImageDigest': meta['pythonBaseDigest'],
            'postgresImage': meta['postgresImage'],
            'call': call,
        },
        'generator': {'name': generator, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},
        'cases': cases,
    }
    sys.stdout.write(json.dumps(doc, indent=1, allow_nan=False) + '\n')
