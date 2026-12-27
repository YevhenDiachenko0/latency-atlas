// What a signal loses in rain and fog, and the way of shortwave around the Earth, by the formulas of the ITU and of geometry.
import { MEAN_RADIUS } from './earth.ts';

/** Height at which shortwave turns back, in km. */
const MIRROR = 300;

/** Length of a shortwave path that bounces between a round Earth and a mirror at this height. */
export function shortwavePath(km: number, hops: number, height = MIRROR): number {
  const half = km / hops / 2 / MEAN_RADIUS;
  const top = MEAN_RADIUS + height;
  return 2 * hops * Math.sqrt(MEAN_RADIUS ** 2 + top ** 2 - 2 * MEAN_RADIUS * top * Math.cos(half));
}

/** The longest hop: the wave leaves and arrives along the ground. */
export const longestHop = (): number => 2 * MEAN_RADIUS * Math.acos(MEAN_RADIUS / (MEAN_RADIUS + MIRROR));

/** A curve of ITU-R P.838-3: bells with height, middle and width, then a straight line. */
interface Curve {
  bells: [height: number, middle: number, width: number][];
  slope: number;
  base: number;
}

// Tables 1 to 4 of ITU-R P.838-3.
const SIDEWAYS_K: Curve = {
  bells: [
    [-5.3398, -0.10008, 1.13098],
    [-0.35351, 1.2697, 0.454],
    [-0.23789, 0.86036, 0.15354],
    [-0.94158, 0.64552, 0.16817],
  ],
  slope: -0.18961,
  base: 0.71147,
};
const SIDEWAYS_ALPHA: Curve = {
  bells: [
    [-0.14318, 1.82442, -0.55187],
    [0.29591, 0.77564, 0.19822],
    [0.32177, 0.63773, 0.13164],
    [-5.3761, -0.9623, 1.47828],
    [16.1721, -3.2998, 3.4399],
  ],
  slope: 0.67849,
  base: -1.95537,
};
const UPRIGHT_K: Curve = {
  bells: [
    [-3.80595, 0.56934, 0.81061],
    [-3.44965, -0.22911, 0.51059],
    [-0.39902, 0.73042, 0.11899],
    [0.50167, 1.07319, 0.27195],
  ],
  slope: -0.16398,
  base: 0.63297,
};
const UPRIGHT_ALPHA: Curve = {
  bells: [
    [-0.07771, 2.3384, -0.76284],
    [0.56727, 0.95545, 0.54039],
    [-0.20238, 1.1452, 0.26809],
    [-48.2991, 0.791669, 0.116226],
    [48.5833, 0.791459, 0.116479],
  ],
  slope: -0.053739,
  base: 0.83433,
};

function heightAt({ bells, slope, base }: Curve, ghz: number): number {
  const x = Math.log10(ghz);
  const sum = bells.reduce(
    (total, [height, middle, width]) => total + height * Math.exp(-(((x - middle) / width) ** 2)),
    0,
  );
  return sum + slope * x + base;
}

/** Loss in rain in dB per km, for so many mm of rain an hour. The waves swing sideways or upright. */
export function rainLoss(ghz: number, mm: number, swing: 'sideways' | 'upright' = 'sideways'): number {
  const k = heightAt(swing === 'sideways' ? SIDEWAYS_K : UPRIGHT_K, ghz);
  const alpha = heightAt(swing === 'sideways' ? SIDEWAYS_ALPHA : UPRIGHT_ALPHA, ghz);
  return 10 ** k * mm ** alpha;
}

/** Loss in fog in dB per km, for so many grams of water in a cubic meter: ITU-R P.840, double Debye model of water. */
export function fogLoss(ghz: number, celsius: number, water: number): number {
  const x = 300 / (273.15 + celsius) - 1;
  const e0 = 77.66 + 103.3 * x;
  const e1 = 0.0671 * e0;
  const e2 = 3.52;
  const slow = 20.2 - 146 * x + 316 * x * x;
  const fast = 39.8 * slow;
  const slowPart = (e0 - e1) / (1 + (ghz / slow) ** 2);
  const fastPart = (e1 - e2) / (1 + (ghz / fast) ** 2);
  const loss = (ghz * slowPart) / slow + (ghz * fastPart) / fast;
  const eta = (2 + slowPart + fastPart + e2) / loss;
  return ((0.819 * ghz) / (loss * (1 + eta ** 2))) * water;
}

/** Share of the power that is left after a loss in dB, in percent. */
export const percentLeft = (dB: number): number => 100 * 10 ** (-dB / 10);
