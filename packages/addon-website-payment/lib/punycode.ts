// Punycode (RFC 3492), the bootstring encoding IDNA uses for non-ASCII
// domain labels. Source: RFC 3492 section 6.3; called by lib/iri.ts for the
// hostname of werkzeug.urls.iri_to_uri.
//
// This is the raw encoder only. IDNA2003 nameprep (case folding, NFKC,
// prohibited characters) is the caller's and is not ported
// (docs/diff/website-payment.md).

const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;

/** RFC 3492 digit: 0-25 are a-z, 26-35 are 0-9. */
function digit(value: number): string {
  return String.fromCharCode(value < 26 ? 0x61 + value : 0x30 + (value - 26));
}

/** RFC 3492 bias adaptation. */
function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let value = firstTime ? Math.floor(delta / DAMP) : Math.floor(delta / 2);
  value += Math.floor(value / numPoints);
  let k = 0;
  while (value > Math.floor(((BASE - TMIN) * TMAX) / 2)) {
    value = Math.floor(value / (BASE - TMIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - TMIN + 1) * value) / (value + SKEW));
}

/** Encode one label (without the `xn--` prefix). */
export function punycodeEncode(label: string): string {
  const codePoints = [...label].map((character) => character.codePointAt(0) ?? 0);
  const output: string[] = [];
  for (const codePoint of codePoints) {
    if (codePoint < 0x80) output.push(String.fromCharCode(codePoint));
  }
  const basicCount = output.length;
  let handled = basicCount;
  if (basicCount > 0) output.push('-');

  let n = INITIAL_N;
  let delta = 0;
  let bias = INITIAL_BIAS;
  while (handled < codePoints.length) {
    let next = Number.POSITIVE_INFINITY;
    for (const codePoint of codePoints) {
      if (codePoint >= n && codePoint < next) next = codePoint;
    }
    delta += (next - n) * (handled + 1);
    n = next;
    for (const codePoint of codePoints) {
      if (codePoint < n) {
        delta += 1;
      } else if (codePoint === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const threshold = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < threshold) break;
          output.push(digit(threshold + ((q - threshold) % (BASE - threshold))));
          q = Math.floor((q - threshold) / (BASE - threshold));
        }
        output.push(digit(q));
        bias = adapt(delta, handled + 1, handled === basicCount);
        delta = 0;
        handled += 1;
      }
    }
    delta += 1;
    n += 1;
  }
  return output.join('');
}
