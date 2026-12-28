import { describe, expect, test } from 'bun:test';

import {
  BetaDistribution,
  ExponentialDistribution,
  NormalDistribution,
  PoissonDistribution,
  TriangularDistribution,
  UniformDistribution,
  WeightedDistribution,
  clamp,
  createDistribution,
  distributionFromDefinition,
  parseDistributionDefinition,
  type RandomSource,
} from '../index';

function seqRandom(values: number[]): RandomSource {
  let i = 0;
  const next = () => values[Math.min(i++, values.length - 1)] ?? 0;
  return {
    random: () => next(),
    randint: (min, max) => {
      // deterministic: map next() into inclusive integer range
      const r = next();
      return Math.floor(min + r * (max - min + 1));
    },
    uniform: (a, b) => a + next() * (b - a),
    gauss: (mean, std) => mean + next() * std,
    expovariate: (rate) => next() / rate,
    betavariate: () => next(),
    triangular: (low, _high, _mode) => low + next(),
    choices: <T>(
      population: readonly T[],
      options?: { weights?: readonly number[]; k?: number },
    ) => {
      const k = options?.k ?? 1;
      const weights = options?.weights;
      const pickOne = (): T => {
        if (!weights) {
          return population[Math.floor(next() * population.length)] as T;
        }
        const total = weights.reduce((a, b) => a + b, 0);
        let x = next() * total;
        for (let idx = 0; idx < population.length; idx++) {
          x -= weights[idx] ?? 0;
          if (x <= 0) return population[idx] as T;
        }
        return population[population.length - 1] as T;
      };
      const out: T[] = [];
      for (let j = 0; j < k; j++) out.push(pickOne());
      return out;
    },
  };
}

describe('distribution parsing', () => {
  test('parseDistributionDefinition parses name and float params', () => {
    expect(parseDistributionDefinition('normal(mean=50, std=10)')).toEqual({
      name: 'normal',
      params: { mean: 50, std: 10 },
    });
    expect(parseDistributionDefinition('uniform()')).toEqual({ name: 'uniform', params: {} });
  });

  test('distributionFromDefinition creates a factory', () => {
    const factory = distributionFromDefinition('normal(mean=1, std=2)');
    const d = factory(seqRandom([0.5]));
    expect(d.sample()).toBe(2); // mean + next*std = 1 + 0.5*2
  });

  test('createDistribution rejects unknown names', () => {
    expect(() => createDistribution('nope', {}, seqRandom([0]))).toThrow('Unknown distribution');
  });
});

describe('base distribution behaviors', () => {
  test('clamp bounds values', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
  });

  test('sampleDiscrete uses unbiased end and floors', () => {
    // uniform unbounded delegates to randint(start,end); our stub maps random to range
    const d = new UniformDistribution(null, null, seqRandom([0.0, 0.999999]));
    expect(d.sampleDiscrete(1, 3)).toBe(1);
    expect(d.sampleDiscrete(1, 3)).toBe(4 - 1); // 3
  });

  test('sampleContinuous clamps fallback when rejection misses bounds', () => {
    // Normal always returns mean+next*std = 100, outside [0,1], so clamp fallback.
    const d = new NormalDistribution(100, 1, seqRandom(Array(200).fill(0)));
    expect(d.sampleContinuous(0, 1)).toBe(1);
  });

  test('choice/pick validate and use distribution sampling', () => {
    const d = new UniformDistribution(0, 1, seqRandom([0, 0, 0.9]));
    expect(d.choice(['a'])).toBe('a');
    expect(() => d.choice([])).toThrow('empty sequence');
    // pick without replacement
    const d2 = new UniformDistribution(0, 1, seqRandom([0, 0, 0]));
    expect(d2.pick(['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
    expect(() => d2.pick(['a'], 2)).toThrow('Sample larger than population');
  });
});

describe('specific distributions', () => {
  test('UniformDistribution bounded samples directly from overlap', () => {
    const d = new UniformDistribution(10, 20, seqRandom([0.5, 0.25]));
    expect(d.sample()).toBe(15);
    // bounded discrete: overlap [10,20] with [12,30] => [12,20]
    expect(d.sampleDiscrete(12, 30)).toBe(14); // 12 + 0.25*(8+1)=14.25 -> floor 14
  });

  test('UniformDistribution validates min/max and unbounded sample()', () => {
    expect(() => new UniformDistribution(5, 1, seqRandom([0]))).toThrow('min');
    const d = new UniformDistribution(null, null, seqRandom([0.42]));
    expect(d.sample()).toBe(0.42);
  });

  test('WeightedDistribution uses baked-in values and rejects bounded sampling', () => {
    const d = new WeightedDistribution(
      new Map<unknown, number>([
        ['a', 1],
        ['b', 0],
      ]),
      seqRandom([0.0, 0.0, 0.0]),
    );
    expect(d.choice(['ignored'])).toBe('a');
    expect(d.choices(['ignored'], { k: 2 })).toEqual(['a', 'a']);
    expect(() => d.sampleDiscrete(0, 1)).toThrow(TypeError);
    expect(() => d.sampleContinuous(0, 1)).toThrow(TypeError);
  });

  test('WeightedDistribution rejects negative weights', () => {
    expect(() => new WeightedDistribution({ a: -1 }, seqRandom([0]))).toThrow('non-negative');
  });

  test('Normal/Exponential validate params', () => {
    expect(() => new NormalDistribution(0, 0, seqRandom([0]))).toThrow('Standard deviation');
    expect(() => new ExponentialDistribution(0, seqRandom([0]))).toThrow('Rate');
  });

  test('BetaDistribution stretches over requested bounds', () => {
    const d = new BetaDistribution(2, 5, seqRandom([0.5, 0.5]));
    expect(d.sample()).toBe(0.5);
    expect(d.sampleDiscrete(10, 19)).toBe(15); // 10 + min(floor(0.5*10), 9) = 15
    expect(d.sampleContinuous(0, 100)).toBe(50);
    expect(() => new BetaDistribution(0, 1, seqRandom([0]))).toThrow('Alpha');
  });

  test('PoissonDistribution uses Knuth algorithm and rejects continuous sampling', () => {
    // random() sequence > L then <= L to produce a count
    // lam=2 => L=e^-2 ~=0.1353; values 0.5,0.5,0.1 => p=0.5(k=1),0.25(k=2),0.025(k=3 stop) => 2
    const d = new PoissonDistribution(2, seqRandom([0.5, 0.5, 0.1]));
    expect(d.sample()).toBe(2);
    expect(() => d.sampleContinuous(0, 1)).toThrow('discrete distribution');
    expect(() => new PoissonDistribution(0, seqRandom([0]))).toThrow('Lambda');
  });

  test('TriangularDistribution validates mode and samples', () => {
    expect(() => new TriangularDistribution(0, 10, 11, seqRandom([0]))).toThrow('mode');
    const d = new TriangularDistribution(1, 5, 2, seqRandom([0.3]));
    expect(d.sample()).toBe(1.3);
  });
});
