# Expected values for tests/python-sum.test.ts: CPython's own `sum()`. Run with the Python of the capture
# image (3.12, see scripts/Dockerfile), for example:
#   docker run --rm -i pkg-tax-capture:<inputs sha> python - < generate-python-sum.py > python-sum.json
# Non-finite numbers are written as the strings "inf", "-inf" and "nan" (JSON has no such numbers).
import json
import random
import sys

rng = random.Random(20260171)


def enc(x):
    return x if x == x and abs(x) != float('inf') else repr(x)


PINNED = [
    [], [-0.0], [-0.0, -0.0], [0.0, -0.0], [0.1, 0.2], [0.1, 0.2, 0.3], [14.03, -99.29, 283.82, -99.27],
    [1e100, 1.0, -1e100], [1.005, 2.675, -3.68], [1e16, 1.0, 1.0, -1e16], [5e-324, -5e-324],
    [1e308, 1e308], [1e308, 1e308, -1e308], [float('inf'), 1.0], [float('inf'), float('-inf')],
    [float('nan'), 1.0], [-1e11 - 0.37, 1e11 + 0.37, 0.01],
]
TABLE = [0.1, 0.2, 0.3, 1.005, 2.675, -0.0, 0.0, 10.0, -50.0, 33.33, 1e11 + 0.37, -123.45, 0.001, 7.7]


def gen():
    out = []
    for _ in range(rng.randint(1, 6)):
        kind = rng.random()
        if kind < 0.4:
            out.append(rng.choice(TABLE))
        elif kind < 0.7:
            out.append(rng.randint(-10**6, 10**6) / 100.0)
        elif kind < 0.9:
            out.append(round(rng.uniform(-1e12, 1e12), rng.choice([0, 2, 3])))
        else:
            out.append(rng.uniform(-1, 1) * 10.0 ** rng.randint(-20, 20))
    return out


cases = PINNED + [gen() for _ in range(300)]
doc = {'python': sys.version.split()[0], 'seed': 20260171,
       'cases': [{'values': [enc(v) for v in c], 'sum': enc(sum(c))} for c in cases]}
sys.stdout.write(json.dumps(doc, indent=1) + '\n')
