// sale.order.line Click & Collect warning
// (website_sale_collect/models/sale_order_line.py).

/**
 * Python's `%g` with the default precision of 6: six significant digits,
 * scientific notation outside [1e-4, 1e6), trailing zeros removed. Used by the
 * `%(...)g` interpolation of sale_order_line.py:15-18.
 */
export function formatGeneral(value: number): string {
  if (value === 0) {
    return '0';
  }
  const rounded = Number(value.toPrecision(6));
  const exponent = Math.floor(Math.log10(Math.abs(rounded)));
  if (exponent < -4 || exponent >= 6) {
    const [mantissa, rawExponent] = rounded.toExponential(5).split('e');
    const scientificExponent = Number(rawExponent);
    const sign = scientificExponent < 0 ? '-' : '+';
    return `${mantissa.replace(/\.?0+$/, '')}e${sign}${String(Math.abs(scientificExponent)).padStart(2, '0')}`;
  }
  const fixed = rounded.toFixed(Math.max(0, 5 - exponent));
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

/**
 * `_get_shop_warning_stock` (sale_order_line.py:9-17): with an in-store
 * delivery method the warning names the quantities available at the location
 * instead of the super message.
 */
export function getShopWarningStock(
  deliveryType: string,
  desiredQuantity: number,
  availableQuantity: number,
  superWarning: () => string,
): string {
  if (deliveryType !== 'in_store') {
    return superWarning();
  }
  return `${formatGeneral(availableQuantity)}/${formatGeneral(desiredQuantity)} available at this location.`;
}
