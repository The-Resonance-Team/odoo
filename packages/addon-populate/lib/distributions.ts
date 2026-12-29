// Pure ports of populate distributions.
// Source: odoo-old/addons/populate/utils/distributions.py (pinned 67611077d3ee).
// The sampling logic is ported; randomness is injected via RandomSource so the
// behavior is deterministic in tests and independent of any global PRNG.

export const MAX_REJECTION_SAMPLES = 100;

export interface RandomSource {
  /** Uniform float in [0, 1). */
  random(): number;
  /** Integer in [min, max] inclusive (Python Random.randint semantics). */
  randint(min: number, max: number): number;
  /** Uniform float in [a, b] (or [b, a]). */
  uniform(a: number, b: number): number;
  /** Gaussian/normal sample. */
  gauss(mean: number, std: number): number;
  /** Exponential variate with rate lambda. */
  expovariate(rate: number): number;
  /** Beta variate. */
  betavariate(alpha: number, beta: number): number;
  /** Triangular variate. */
  triangular(low: number, high: number, mode: number): number;
  /** Weighted choice returning one element. */
  choices<T>(population: readonly T[], options?: { weights?: readonly number[]; k?: number }): T[];
}

export function clamp(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(value, maxValue));
}

export type DistributionFactory = (random: RandomSource) => Distribution;

export interface Distribution {
  readonly name: string;
  sample(): number;
  sampleDiscrete(start: number, end: number): number;
  sampleContinuous(start: number, end: number): number;
  choice<T>(seq: readonly T[]): T;
  choices<T>(seq: readonly T[], options?: { k?: number }): T[];
  pick<T>(seq: readonly T[], k: number): T[];
}

export abstract class BaseDistribution implements Distribution {
  abstract readonly name: string;
  constructor(protected readonly random: RandomSource) {}

  abstract sample(): number;

  protected validateSampleParams(start: number, end: number): void {
    if (start >= end) {
      throw new Error(`Requires start < end, got start=${start}, end=${end} instead.`);
    }
  }

  protected trySampleBounded(start: number, end: number): number | null {
    for (let i = 0; i < MAX_REJECTION_SAMPLES; i++) {
      const candidate = this.sample();
      if (start <= candidate && candidate <= end) {
        return candidate;
      }
    }
    return null;
  }

  sampleDiscrete(start: number, end: number): number {
    this.validateSampleParams(start, end);
    // Sample from [start, end+1) and floor, so every integer in [start, end]
    // gets equal probability (round() would halve the probability of endpoints).
    const unbiasedEnd = end + (1 - 1e-9);
    const sample = this.trySampleBounded(start, unbiasedEnd);
    const value = sample === null ? clamp(this.sample(), start, unbiasedEnd) : sample;
    return Math.floor(value);
  }

  sampleContinuous(start: number, end: number): number {
    this.validateSampleParams(start, end);
    const sample = this.trySampleBounded(start, end);
    return sample === null ? clamp(this.sample(), start, end) : sample;
  }

  choice<T>(seq: readonly T[]): T {
    if (seq.length === 0) {
      throw new Error('Cannot choose from an empty sequence');
    }
    if (seq.length === 1) {
      return seq[0];
    }
    const idx = this.sampleDiscrete(0, seq.length - 1);
    if (!(idx >= 0 && idx <= seq.length - 1)) {
      throw new Error('sampleDiscrete returned out-of-range index');
    }
    return seq[idx];
  }

  choices<T>(seq: readonly T[], options?: { k?: number }): T[] {
    if (seq.length === 0) {
      throw new Error('Cannot choose from an empty sequence');
    }
    const k = options?.k ?? 1;
    const out: T[] = [];
    for (let i = 0; i < k; i++) out.push(this.choice(seq));
    return out;
  }

  pick<T>(seq: readonly T[], k: number): T[] {
    if (seq.length === 0) {
      throw new Error('Cannot choose from an empty sequence');
    }
    if (k > seq.length) {
      throw new Error('Sample larger than population');
    }
    const available = Array.from({ length: seq.length }, (_, i) => i);
    const indexes: number[] = [];
    for (let i = 0; i < k; i++) {
      const pos = available.length > 1 ? this.sampleDiscrete(0, available.length - 1) : 0;
      indexes.push(available.splice(pos, 1)[0]);
    }
    return indexes.map((i) => seq[i]);
  }
}

export class WeightedDistribution extends BaseDistribution {
  readonly name = 'weighted';
  private readonly values: unknown[];
  private readonly weights: number[];

  constructor(
    weightedValues: ReadonlyMap<unknown, number> | Record<string, number>,
    random: RandomSource,
  ) {
    super(random);
    const entries =
      weightedValues instanceof Map
        ? [...weightedValues.entries()]
        : Object.entries(weightedValues);
    this.values = entries.map(([k]) => k);
    this.weights = entries.map(([, w]) => w);
    if (this.weights.some((w) => w < 0)) {
      throw new Error('Weights must be non-negative.');
    }
  }

  sample(): number {
    return this.random.choices(this.values, { weights: this.weights, k: 1 })[0] as number;
  }

  sampleDiscrete(_start: number, _end: number): number {
    throw new TypeError(
      'WeightedDistribution is a discrete distribution and does not support rejection sampling. Use sample() instead.',
    );
  }

  sampleContinuous(_start: number, _end: number): number {
    throw new TypeError(
      'WeightedDistribution is a discrete distribution and does not support rejection sampling. Use sample() instead.',
    );
  }

  override choice<T>(_seq: readonly T[]): T {
    return this.random.choices(this.values as T[], { weights: this.weights, k: 1 })[0];
  }

  override choices<T>(_seq: readonly T[], options?: { k?: number }): T[] {
    const k = options?.k ?? 1;
    return this.random.choices(this.values as T[], { weights: this.weights, k });
  }
}
