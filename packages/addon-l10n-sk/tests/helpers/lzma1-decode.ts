// Test-only raw LZMA1 decoder, used to check the Odoo PAY by square reference
// vectors. The production encoder cannot compress (Bun and Node ship no LZMA
// codec), so the tests decompress liblzma's output and compare the payment
// data model field by field.
//
// Follows the LZMA specification (LzmaSpec.cpp of the LZMA SDK): a range
// decoder, the 12-state machine, rep distances, literal/match/len coders.
// Only what the SK vectors use is implemented; the filter settings are fixed
// to Odoo's (lc=3, lp=0, pb=2).

const NUM_STATES = 12;
const POS_STATES_MAX = 16;
const NUM_LEN_TO_POS_STATES = 4;
const NUM_POS_SLOT_BITS = 6;
const START_POS_MODEL_INDEX = 4;
const END_POS_MODEL_INDEX = 14;
const NUM_FULL_DISTANCES = 1 << (END_POS_MODEL_INDEX >> 1);
const NUM_ALIGN_BITS = 4;
const ALIGN_TABLE_SIZE = 1 << NUM_ALIGN_BITS;
const MATCH_MIN_LEN = 2;
const NUM_LOW_LEN_BITS = 3;
const NUM_MID_LEN_BITS = 3;
const NUM_HIGH_LEN_BITS = 8;
const NUM_LOW_LEN_SYMBOLS = 1 << NUM_LOW_LEN_BITS;
const NUM_MID_LEN_SYMBOLS = 1 << NUM_MID_LEN_BITS;

const LC = 3;
const LP = 0;
const PB = 2;

const makeProbs = (size: number): Uint16Array => new Uint16Array(size).fill(1024);

class RangeDecoder {
  private range = 0xffffffff;
  private code = 0;
  private cursor = 0;

  constructor(private readonly bytes: Uint8Array) {
    if (bytes[0] !== 0) throw new Error('first LZMA byte must be 0');
    for (let i = 0; i < 5; i += 1) this.code = (this.code * 256 + (bytes[i] ?? 0)) >>> 0;
    this.cursor = 5;
  }

  private normalize(): void {
    if (this.range < 0x1000000) {
      this.range = (this.range << 8) >>> 0;
      this.code = ((this.code << 8) | (this.bytes[this.cursor++] ?? 0)) >>> 0;
    }
  }

  bit(probs: Uint16Array, index: number): number {
    const prob = probs[index] as number;
    const bound = (this.range >>> 11) * prob;
    let bit: number;
    if (this.code < bound) {
      this.range = bound;
      probs[index] = prob + ((2048 - prob) >>> 5);
      bit = 0;
    } else {
      this.range = (this.range - bound) >>> 0;
      this.code = (this.code - bound) >>> 0;
      probs[index] = prob - (prob >>> 5);
      bit = 1;
    }
    this.normalize();
    return bit;
  }

  bitTree(probs: Uint16Array, base: number, numBits: number): number {
    let m = 1;
    for (let i = 0; i < numBits; i += 1) m = (m << 1) + this.bit(probs, base + m);
    return m - (1 << numBits);
  }

  reverseBitTree(probs: Uint16Array, base: number, numBits: number): number {
    let m = 1;
    let symbol = 0;
    for (let i = 0; i < numBits; i += 1) {
      const bit = this.bit(probs, base + m);
      m = (m << 1) + bit;
      symbol |= bit << i;
    }
    return symbol;
  }

  directBits(numBits: number): number {
    let result = 0;
    for (let i = 0; i < numBits; i += 1) {
      this.range = this.range >>> 1;
      this.code = (this.code - this.range) >>> 0;
      const t = 0 - (this.code >>> 31);
      this.code = (this.code + (this.range & t)) >>> 0;
      this.normalize();
      result = ((result << 1) + (t + 1)) >>> 0;
    }
    return result;
  }
}

class LenDecoder {
  private readonly choice = makeProbs(1);
  private readonly choice2 = makeProbs(1);
  private readonly low = makeProbs(POS_STATES_MAX * NUM_LOW_LEN_SYMBOLS);
  private readonly mid = makeProbs(POS_STATES_MAX * NUM_MID_LEN_SYMBOLS);
  private readonly high = makeProbs(1 << NUM_HIGH_LEN_BITS);

  constructor(private readonly decoder: RangeDecoder) {}

  decode(posState: number): number {
    if (this.decoder.bit(this.choice, 0) === 0) {
      return this.decoder.bitTree(this.low, posState * NUM_LOW_LEN_SYMBOLS, NUM_LOW_LEN_BITS);
    }
    if (this.decoder.bit(this.choice2, 0) === 0) {
      return (
        NUM_LOW_LEN_SYMBOLS +
        this.decoder.bitTree(this.mid, posState * NUM_MID_LEN_SYMBOLS, NUM_MID_LEN_BITS)
      );
    }
    return (
      NUM_LOW_LEN_SYMBOLS +
      NUM_MID_LEN_SYMBOLS +
      this.decoder.bitTree(this.high, 0, NUM_HIGH_LEN_BITS)
    );
  }
}

/** Decode one raw LZMA1 stream (end marker terminated) to bytes. */
export function lzma1Decode(compressed: Uint8Array): Uint8Array {
  const decoder = new RangeDecoder(compressed);
  const isMatch = makeProbs(NUM_STATES * POS_STATES_MAX);
  const isRep = makeProbs(NUM_STATES);
  const isRepG0 = makeProbs(NUM_STATES);
  const isRepG1 = makeProbs(NUM_STATES);
  const isRepG2 = makeProbs(NUM_STATES);
  const isRep0Long = makeProbs(NUM_STATES * POS_STATES_MAX);
  const posSlot = makeProbs(NUM_LEN_TO_POS_STATES * (1 << NUM_POS_SLOT_BITS));
  const specPos = makeProbs(NUM_FULL_DISTANCES - END_POS_MODEL_INDEX);
  const align = makeProbs(ALIGN_TABLE_SIZE);
  const literal = makeProbs(0x300 << (LC + LP));
  const lenDecoder = new LenDecoder(decoder);
  const repLenDecoder = new LenDecoder(decoder);

  const out: number[] = [];
  let state = 0;
  let rep0 = 0;
  let rep1 = 0;
  let rep2 = 0;
  let rep3 = 0;
  const pbMask = (1 << PB) - 1;
  const lpMask = (1 << LP) - 1;

  for (;;) {
    const posState = out.length & pbMask;
    if (decoder.bit(isMatch, (state << 4) + posState) === 0) {
      const prevByte = out.length > 0 ? (out[out.length - 1] as number) : 0;
      const litState = ((out.length & lpMask) << LC) + (prevByte >>> (8 - LC));
      const base = 0x300 * litState;
      let symbol = 1;
      if (state >= 7) {
        let matchByte = out[out.length - rep0 - 1] as number;
        do {
          const matchBit = (matchByte >>> 7) & 1;
          matchByte <<= 1;
          const bit = decoder.bit(literal, base + ((1 + matchBit) << 8) + symbol);
          symbol = (symbol << 1) | bit;
          if (matchBit !== bit) break;
        } while (symbol < 0x100);
      }
      while (symbol < 0x100) symbol = (symbol << 1) | decoder.bit(literal, base + symbol);
      out.push(symbol & 0xff);
      state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6;
      continue;
    }

    let len = 0;
    if (decoder.bit(isRep, state) === 1) {
      if (decoder.bit(isRepG0, state) === 0) {
        if (decoder.bit(isRep0Long, (state << 4) + posState) === 0) {
          state = state < 7 ? 9 : 11;
          out.push(out[out.length - rep0 - 1] as number);
          continue;
        }
      } else {
        let dist: number;
        if (decoder.bit(isRepG1, state) === 0) {
          dist = rep1;
        } else {
          if (decoder.bit(isRepG2, state) === 0) {
            dist = rep2;
          } else {
            dist = rep3;
            rep3 = rep2;
          }
          rep2 = rep1;
        }
        rep1 = rep0;
        rep0 = dist;
      }
      len = repLenDecoder.decode(posState);
      state = state < 7 ? 8 : 11;
    } else {
      rep3 = rep2;
      rep2 = rep1;
      rep1 = rep0;
      len = lenDecoder.decode(posState);
      state = state < 7 ? 7 : 10;
      const slot = decoder.bitTree(
        posSlot,
        Math.min(len, NUM_LEN_TO_POS_STATES - 1) << 6,
        NUM_POS_SLOT_BITS,
      );
      if (slot < START_POS_MODEL_INDEX) {
        rep0 = slot;
      } else {
        const numDirectBits = (slot >>> 1) - 1;
        rep0 = ((2 | (slot & 1)) << numDirectBits) >>> 0;
        if (slot < END_POS_MODEL_INDEX) {
          rep0 = (rep0 + decoder.reverseBitTree(specPos, rep0 - slot - 1, numDirectBits)) >>> 0;
        } else {
          rep0 = (rep0 + ((decoder.directBits(numDirectBits - 4) << 4) >>> 0)) >>> 0;
          rep0 = (rep0 + decoder.reverseBitTree(align, 0, NUM_ALIGN_BITS)) >>> 0;
          if (rep0 === 0xffffffff) break; // end marker
        }
      }
    }
    len += MATCH_MIN_LEN;
    for (let i = 0; i < len; i += 1) {
      out.push(out[out.length - rep0 - 1] as number);
    }
  }
  return Uint8Array.from(out);
}
