# Generates float-round-errors.json: the outcome of Odoo's float_round on non-finite and out-of-range values,
# by running odoo/tools/float_utils.py itself. Usage: python3 gen-float-round-errors.py <odoo-checkout> > float-round-errors.json
import importlib.util
import json
import sys

spec = importlib.util.spec_from_file_location('float_utils', sys.argv[1] + '/odoo/tools/float_utils.py')
fu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fu)


def enc(x):
    if x != x:
        return 'nan'
    if x in (float('inf'), float('-inf')):
        return 'inf' if x > 0 else '-inf'
    if x == 0 and str(x).startswith('-'):
        return '-0.0'
    return x


VALUES = [float('nan'), float('inf'), float('-inf'), 1e308, -1e308, 1.7976931348623157e308, 1e307, 1.7e306, 1.8e306,
          1.79e306, 1e305, 1e300, 5e-324, 1e-320, 1e-310, 1e-300, -5e-324, 1.5, 2.5, -2.5, 0.0, -0.0, 123456.789]
PRECISIONS = [('precision_rounding', 0.01), ('precision_rounding', 1.0), ('precision_rounding', 0.5),
              ('precision_rounding', 1e-10), ('precision_rounding', 1e3), ('precision_rounding', 1e-5),
              ('precision_digits', 0), ('precision_digits', 2), ('precision_digits', 9), ('precision_digits', 300)]
METHODS = ['HALF-UP', 'HALF-DOWN', 'HALF-EVEN', 'UP', 'DOWN']
cases = []
for value in VALUES:
    for key, precision in PRECISIONS:
        for method in METHODS:
            try:
                outcome = {'result': enc(fu.float_round(value, rounding_method=method, **{key: precision}))}
            except (ValueError, OverflowError) as exc:
                outcome = {'error': type(exc).__name__}
            cases.append({'input': enc(value), 'precision': {key: precision}, 'method': method, **outcome})
print(json.dumps(cases, indent=1, sort_keys=True))
