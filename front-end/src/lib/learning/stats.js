// Small, dependency-free statistics helpers used by the learning engine.

export function mean(values) {
  if (!values.length) return NaN;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function stdDev(values) {
  // Population standard deviation (what classical test theory uses).
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((acc, v) => acc + (v - m) ** 2, 0) / values.length);
}

/**
 * Wilson score interval for a binomial proportion.
 * Better behaved than the normal approximation for small n and for
 * proportions near 0 or 1, which is exactly the situation of a student
 * who has answered only a handful of questions on a topic.
 * @returns {{ p: number, low: number, high: number }}
 */
export function wilsonInterval(successes, trials, z = 1.6449 /* 90% two-sided */) {
  if (trials <= 0) return { p: NaN, low: 0, high: 1 };
  const p = successes / trials;
  const z2 = z * z;
  const denom = 1 + z2 / trials;
  const centre = (p + z2 / (2 * trials)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials))) / denom;
  return { p, low: Math.max(0, centre - margin), high: Math.min(1, centre + margin) };
}

/**
 * Point-biserial correlation between a dichotomous item (0/1) and a
 * continuous score. Returns null when it is undefined (no variance).
 */
export function pointBiserial(itemScores, totals) {
  const n = itemScores.length;
  if (n !== totals.length || n < 2) return null;
  const sd = stdDev(totals);
  if (sd === 0) return null;
  const ones = [];
  const zeros = [];
  itemScores.forEach((x, i) => (x ? ones : zeros).push(totals[i]));
  if (!ones.length || !zeros.length) return null;
  const p = ones.length / n;
  return ((mean(ones) - mean(zeros)) / sd) * Math.sqrt(p * (1 - p));
}

/** Least-squares slope of y against x (used for score trends). */
export function linearSlope(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Confidence interval for a correlation coefficient via Fisher's z
 * transform: z = atanh(r), SE = 1/sqrt(n-3). Returns null for n < 4.
 */
export function correlationInterval(r, n, z = 1.6449 /* 90% */) {
  if (r === null || !Number.isFinite(r) || n < 4) return null;
  const clipped = Math.max(-0.999999, Math.min(0.999999, r));
  const fz = Math.atanh(clipped);
  const se = 1 / Math.sqrt(n - 3);
  return { low: Math.tanh(fz - z * se), high: Math.tanh(fz + z * se) };
}
