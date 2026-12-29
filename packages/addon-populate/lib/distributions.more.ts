import { BaseDistribution, RandomSource, DistributionFactory, Distribution } from './distributions';

export class NormalDistribution extends BaseDistribution {
  readonly name = 'normal';
  constructor(
    private readonly mean: number,
    private readonly std: number,
    random: RandomSource,
  ) {
    super(random);
    if (std <= 0) {
      throw new Error(`Standard deviation must be positive, get ${std} instead.`);
    }
  }

  sample(): number {
    return this.random.gauss(this.mean, this.std);
  }
}

export class UniformDistribution extends BaseDistribution {
  readonly name = 'uniform';
  private readonly min: number | null;
  private readonly max: number | null;

  constructor(min: number | null = null, max: number | null = null, random: RandomSource) {
    super(random);
    if (min !== null && max !== null && min >= max) {
      throw new Error(`\`min\` must be less than \`max\`, got min=${min}, max=${max} instead.`);
    }
    this.min = min;
    this.max = max;
  }

  private get isBounded(): boolean {
    return this.min !== null && this.max !== null;
  }

  sample(): number {
    return this.isBounded
      ? this.random.uniform(this.min as number, this.max as number)
      : this.random.random();
  }

  sampleDiscrete(start: number, end: number): number {
    this.validateSampleParams(start, end);
    if (this.isBounded) {
      const low = Math.max(start, this.min as number);
      const high = Math.min(end, this.max as number);
      return this.random.randint(low, high);
    }
    return this.random.randint(start, end);
  }

  sampleContinuous(start: number, end: number): number {
    this.validateSampleParams(start, end);
    if (this.isBounded) {
      const low = Math.max(start, this.min as number);
      const high = Math.min(end, this.max as number);
      return this.random.uniform(low, high);
    }
    return this.random.uniform(start, end);
  }
}

export class ExponentialDistribution extends BaseDistribution {
  readonly name = 'exponential';
  constructor(
    private readonly rate: number,
    random: RandomSource,
  ) {
    super(random);
    if (rate <= 0) {
      throw new Error(`Rate must be positive, got ${rate} instead.`);
    }
  }

  sample(): number {
    return this.random.expovariate(this.rate);
  }
}

export class BetaDistribution extends BaseDistribution {
  readonly name = 'beta';
  constructor(
    private readonly alpha: number,
    private readonly beta: number,
    random: RandomSource,
  ) {
    super(random);
    if (alpha <= 0) {
      throw new Error(`Alpha must be positive, got ${alpha} instead.`);
    }
    if (beta <= 0) {
      throw new Error(`Beta must be positive, got ${beta} instead.`);
    }
  }

  sample(): number {
    return this.random.betavariate(this.alpha, this.beta);
  }

  // Beta is natively normalized within [0, 1]; stretch over requested bounds.
  sampleDiscrete(start: number, end: number): number {
    this.validateSampleParams(start, end);
    const span = end - start + 1;
    return start + Math.min(Math.floor(this.sample() * span), span - 1);
  }

  sampleContinuous(start: number, end: number): number {
    this.validateSampleParams(start, end);
    return start + this.sample() * (end - start);
  }
}

export class PoissonDistribution extends BaseDistribution {
  readonly name = 'poisson';
  constructor(
    private readonly lam: number,
    random: RandomSource,
  ) {
    super(random);
    if (lam <= 0) {
      throw new Error(`Lambda must be positive, got ${lam} instead.`);
    }
  }

  sample(): number {
    // Knuth's algorithm for Poisson sampling.
    const L = Math.exp(-this.lam);
    let k = 0;
    let p = 1;
    while (p > L) {
      k += 1;
      p *= this.random.random();
    }
    return k - 1;
  }

  sampleContinuous(_start: number, _end: number): number {
    throw new TypeError(
      'PoissonDistribution is a discrete distribution and does not support continuous sampling. Use sample_discrete() instead.',
    );
  }
}

export class TriangularDistribution extends BaseDistribution {
  readonly name = 'triangular';
  constructor(
    private readonly min: number,
    private readonly max: number,
    private readonly mode: number,
    random: RandomSource,
  ) {
    super(random);
    if (!(min <= mode && mode <= max)) {
      throw new Error(
        `\`mode\` must be between \`min\` and \`max\`, got min=${min}, max=${max}, mode=${mode} instead.`,
      );
    }
  }

  sample(): number {
    return this.random.triangular(this.min, this.max, this.mode);
  }
}

export type DistributionName =
  | 'normal'
  | 'uniform'
  | 'exponential'
  | 'beta'
  | 'poisson'
  | 'triangular';

export function parseDistributionDefinition(definition: string): {
  name: string;
  params: Record<string, number>;
} {
  const match = definition.trim().match(/^(\w+)\((.*)\)$/);
  if (!match) {
    throw new Error(
      `Invalid distribution format: '${definition}'. Expected format: 'name(param1=value1, param2=value2)', e.g. 'normal(mean=50, std=10)'.`,
    );
  }
  const name = match[1];
  const paramsStr = match[2];
  const params: Record<string, number> = {};
  if (paramsStr.trim()) {
    for (const param of paramsStr.split(',')) {
      const [key, value] = param.split('=');
      params[key.trim()] = Number.parseFloat(value.trim());
    }
  }
  return { name, params };
}

export function createDistribution(
  name: string,
  params: Record<string, number>,
  random: RandomSource,
): Distribution {
  switch (name) {
    case 'normal':
      return new NormalDistribution(params.mean, params.std, random);
    case 'uniform':
      return new UniformDistribution(params.min ?? null, params.max ?? null, random);
    case 'exponential':
      return new ExponentialDistribution(params.rate, random);
    case 'beta':
      return new BetaDistribution(params.alpha, params.beta, random);
    case 'poisson':
      return new PoissonDistribution(params.lam, random);
    case 'triangular':
      return new TriangularDistribution(params.min, params.max, params.mode, random);
    default:
      throw new Error(`Unknown distribution: ${name}`);
  }
}

export function distributionFromDefinition(
  definition: string,
): DistributionFactory & { readonly definition: string } {
  const { name, params } = parseDistributionDefinition(definition);
  const factory = ((random: RandomSource) =>
    createDistribution(name, params, random)) as DistributionFactory & {
    definition: string;
  };
  factory.definition = definition;
  return factory;
}
