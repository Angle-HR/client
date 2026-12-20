// A small property-testing helper for Vitest: random inputs from a fixed seed,
// and when a property fails, the smallest failing input it can find.
//
// Not a dependency: the Docker image installs from bun.lock, so a new package
// means updating it with Bun. This covers what the tests here need.
//
//   forAll(gen.record({ name: gen.text() }), ({ name }) => expect(fit(name)).toBe(true))
//
// PROPERTY_SEED and PROPERTY_RUNS override the seed and the number of runs.

type Rng = () => number

interface Gen<T> {
  /** A random value. `size` grows from 0 to 1 over a run, so early cases are small. */
  sample(rng: Rng, size: number): T
  /** Smaller values to try when `value` fails, most promising first. */
  shrink(value: T): Iterable<T>
}

/** mulberry32: small, fast and the same on every machine. */
function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const noShrink = function* <T>(): Iterable<T> {}

function int(min: number, max: number): Gen<number> {
  return {
    sample: (rng) => min + Math.floor(rng() * (max - min + 1)),
    *shrink(value) {
      const target = min <= 0 && max >= 0 ? 0 : min
      if (value === target) return
      yield target
      let step = Math.trunc((value - target) / 2)
      while (step !== 0) {
        yield value - step
        step = Math.trunc(step / 2)
      }
    },
  }
}

function constant<T>(value: T): Gen<T> {
  return { sample: () => value, shrink: noShrink }
}

function oneOf<T>(...values: readonly T[]): Gen<T> {
  return {
    sample: (rng) => values[Math.floor(rng() * values.length)] as T,
    *shrink(value) {
      yield* values.slice(0, values.indexOf(value))
    },
  }
}

function bool(): Gen<boolean> {
  return oneOf(false, true)
}

/** Picks one of the generators, weighted. */
function frequency<T>(...choices: ReadonlyArray<readonly [number, Gen<T>]>): Gen<T> {
  const total = choices.reduce((sum, [weight]) => sum + weight, 0)
  return {
    sample(rng, size) {
      let pick = rng() * total
      for (const [weight, g] of choices) {
        pick -= weight
        if (pick < 0) return g.sample(rng, size)
      }
      return (choices.at(-1) as (typeof choices)[number])[1].sample(rng, size)
    },
    *shrink(value) {
      for (const [, g] of choices) yield* g.shrink(value)
    },
  }
}

function array<T>(item: Gen<T>, maxLength = 12): Gen<T[]> {
  return {
    sample(rng, size) {
      const length = Math.floor(rng() * (Math.ceil(maxLength * size) + 1))
      return Array.from({ length }, () => item.sample(rng, size))
    },
    *shrink(value) {
      if (value.length === 0) return
      yield []
      for (let i = 0; i < value.length; i++) yield [...value.slice(0, i), ...value.slice(i + 1)]
      for (const [i, element] of value.entries()) {
        for (const smaller of item.shrink(element)) {
          yield [...value.slice(0, i), smaller, ...value.slice(i + 1)]
        }
      }
    },
  }
}

// Characters that break naive text handling: spaces of every kind, a zero-width
// space, a right-to-left mark, combining accents, an emoji with a joiner,
// non-Latin scripts and characters that mean something in emails and HTML.
const AWKWARD = [
  ' ',
  '\t',
  '\n',
  ' ',
  ' ',
  '​',
  '‏',
  '́',
  '😀',
  '👩‍💻',
  '你',
  'ß',
  'İ',
  'ﬀ',
  'ä',
  'Ω',
  '@',
  '.',
  '+',
  '-',
  '_',
  '<',
  '>',
  '&',
  '"',
  "'",
  '/',
  '\\',
  '%',
  '0',
  '9',
]
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** Text made of `alphabet` (default: letters, digits and the awkward characters above). */
function text(maxLength = 24, alphabet: readonly string[] = [...LETTERS, ...AWKWARD]): Gen<string> {
  const chars = array(oneOf(...alphabet), maxLength)
  return {
    sample: (rng, size) => chars.sample(rng, size).join(''),
    *shrink(value) {
      for (const smaller of chars.shrink(Array.from(value))) yield smaller.join('')
    },
  }
}

function map<T, U>(g: Gen<T>, to: (value: T) => U, from?: (value: U) => T | undefined): Gen<U> {
  return {
    sample: (rng, size) => to(g.sample(rng, size)),
    *shrink(value) {
      const original = from?.(value)
      if (original === undefined) return
      for (const smaller of g.shrink(original)) yield to(smaller)
    },
  }
}

function record<T extends Record<string, unknown>>(shape: { [K in keyof T]: Gen<T[K]> }): Gen<T> {
  const keys = Object.keys(shape) as Array<keyof T>
  return {
    sample(rng, size) {
      const out = {} as T
      for (const key of keys) out[key] = shape[key].sample(rng, size)
      return out
    },
    *shrink(value) {
      for (const key of keys) {
        for (const smaller of shape[key].shrink(value[key])) yield { ...value, [key]: smaller }
      }
    },
  }
}

function tuple<T extends unknown[]>(...items: { [K in keyof T]: Gen<T[K]> }): Gen<T> {
  return {
    sample: (rng, size) => items.map((g) => g.sample(rng, size)) as T,
    *shrink(value) {
      for (const [i, item] of items.entries()) {
        for (const smaller of item.shrink(value[i])) {
          const next = [...value] as T
          next[i] = smaller
          yield next
        }
      }
    },
  }
}

interface ForAllOptions {
  runs?: number
  seed?: number
  /** At most this many shrink steps (2000; fewer for slow properties, such as a render). */
  shrinks?: number
}

const envNumber = (name: string): number | undefined => {
  const raw = typeof process === 'undefined' ? undefined : process.env[name]
  return raw ? Number(raw) : undefined
}

function failsOn<T>(property: (value: T) => unknown, value: T): unknown {
  try {
    const result = property(value)
    return result === false ? new Error('property returned false') : null
  } catch (error) {
    return error
  }
}

/**
 * Runs `property` on `runs` random values. It fails by throwing (an `expect`)
 * or by returning false. On failure the input is shrunk and the error names the
 * seed, so the same run can be repeated with PROPERTY_SEED.
 */
function forAll<T>(g: Gen<T>, property: (value: T) => unknown, options: ForAllOptions = {}): void {
  const runs = envNumber('PROPERTY_RUNS') ?? options.runs ?? 200
  const seed = envNumber('PROPERTY_SEED') ?? options.seed ?? 20261211
  const rng = seeded(seed)
  for (let run = 0; run < runs; run++) {
    const value = g.sample(rng, runs === 1 ? 1 : run / (runs - 1))
    let error = failsOn(property, value)
    if (!error) continue
    let smallest = value
    let steps = 0
    const limit = options.shrinks ?? 2000
    shrinking: while (steps < limit) {
      for (const candidate of g.shrink(smallest)) {
        steps++
        const candidateError = failsOn(property, candidate)
        if (candidateError) {
          smallest = candidate
          error = candidateError
          continue shrinking
        }
        if (steps >= limit) break
      }
      break
    }
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Property failed on run ${run + 1} of ${runs} (seed ${seed}, ${steps} shrink steps).\n` +
        `Smallest failing input: ${JSON.stringify(smallest)}\n${message}`,
    )
  }
}

async function failsOnAsync<T>(property: (value: T) => unknown, value: T): Promise<unknown> {
  try {
    const result = await property(value)
    return result === false ? new Error('property returned false') : null
  } catch (error) {
    return error
  }
}

/** forAll for a property that awaits, such as one that makes a (mocked) request. */
async function forAllAsync<T>(
  g: Gen<T>,
  property: (value: T) => unknown,
  options: ForAllOptions = {},
): Promise<void> {
  const runs = envNumber('PROPERTY_RUNS') ?? options.runs ?? 200
  const seed = envNumber('PROPERTY_SEED') ?? options.seed ?? 20261211
  const rng = seeded(seed)
  for (let run = 0; run < runs; run++) {
    const value = g.sample(rng, runs === 1 ? 1 : run / (runs - 1))
    let error = await failsOnAsync(property, value)
    if (!error) continue
    let smallest = value
    let steps = 0
    const limit = options.shrinks ?? 500
    shrinking: while (steps < limit) {
      for (const candidate of g.shrink(smallest)) {
        steps++
        const candidateError = await failsOnAsync(property, candidate)
        if (candidateError) {
          smallest = candidate
          error = candidateError
          continue shrinking
        }
        if (steps >= limit) break
      }
      break
    }
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Property failed on run ${run + 1} of ${runs} (seed ${seed}, ${steps} shrink steps).\n` +
        `Smallest failing input: ${JSON.stringify(smallest)}\n${message}`,
    )
  }
}

const gen = { array, bool, constant, frequency, int, map, oneOf, record, text, tuple }

export { AWKWARD, forAll, forAllAsync, gen, seeded }
export type { Gen, Rng }
