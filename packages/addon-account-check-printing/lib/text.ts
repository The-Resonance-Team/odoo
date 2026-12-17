// Small string helpers shared by the check printing port.
// Python len() and slicing count code points; JS counts UTF-16 units.

export function codePointLength(value: string): number {
  return [...value].length;
}
