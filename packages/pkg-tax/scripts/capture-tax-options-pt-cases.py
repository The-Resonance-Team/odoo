# Prepended to capture-tax-options-pt.py by capture-tax-options.sh.


def capture_pt_cases(line):
    """Exercise both rounding stages, signs, multiple lines and currencies."""
    return [
        ("half-cent-excluded", [line(["hundred"], 0.005)], False),
        (
            "two-line-delta",
            [
                line(["vat23"], 12.12, quantity=12.12),
                line(["vat23"], 12.12, id=1, quantity=12.12),
            ],
            False,
        ),
        (
            "small-multiple-lines",
            [
                line(["vat23"], 0.03),
                line(["vat23"], 0.03, id=1),
                line(["vat23"], 0.03, id=2),
            ],
            False,
        ),
        ("price-included", [line(["included23"], 10.005)], False),
        ("mixed-tax-modes", [line(["vat23", "included23"], 0.055)], False),
        ("different-rates", [line(["vat23", "vat6"], 0.055)], False),
        ("negative-tax", [line(["vat23", "negative"], 0.055)], False),
        ("zero-tax", [line(["zero"], 0.005)], False),
        ("fixed-tax", [line(["fixed"], 0.005, quantity=3.0)], False),
        ("negative-price", [line(["hundred"], -0.005)], False),
        ("refund", [line(["vat23"], 0.055, isRefund=True)], False),
        ("discount", [line(["vat23"], 1.23, quantity=2.5, discount=13.0)], False),
        (
            "foreign-currency",
            [
                line(["hundred"], 0.005, rate=1.3),
                line(["vat23"], 0.055, id=1, rate=1.3),
            ],
            True,
        ),
    ]
