/** Task 4: Frog Jump Adventure — addition on a number line. Pure rules, no DOM or React. */

import type { Rng } from './papers';

/** Pads are numbered 0 through PAD_MAX (inclusive). */
export const PAD_MIN = 0;
export const PAD_MAX = 10;
/** Number of pads on the number line (0–10). */
export const PAD_COUNT = PAD_MAX - PAD_MIN + 1; // 11

/** Number of addition rounds per game. */
export const ROUNDS_PER_GAME = 5;

/** Maximum number of forward jumps in a single round. */
export const MAX_JUMPS = 5;

/** A single addition problem: frog starts at `a`, makes `b` forward jumps, lands on `answer`. */
export interface FrogProblem {
  /** Starting pad — the first addend (addend 1). */
  a: number;
  /** Number of forward jumps — the second addend (addend 2). */
  b: number;
  /** a + b — the pad the frog must reach. */
  answer: number;
}

/**
 * Curated pool of (a, b) pairs that give varied, Class-1-appropriate addition problems.
 *
 * Selection criteria:
 *   - Covers every value of b from 1 to MAX_JUMPS (5).
 *   - Covers every starting pad a from 0 to 9.
 *   - Every pair satisfies a + b ≤ PAD_MAX (10).
 *   - Mixes easy (small b), medium (b = 2–3) and stretchy (b = 4–5) problems.
 *   - Multiple pairs per b-value so the shuffle produces genuinely different games.
 *
 * Exported so tests can assert pool invariants without reimplementing them.
 */
export const PROBLEM_POOL: ReadonlyArray<readonly [number, number]> = [
  // b = 1  (one hop — good warmup)
  [0, 1], [1, 1], [2, 1], [3, 1], [4, 1],
  [5, 1], [6, 1], [7, 1], [8, 1], [9, 1],

  // b = 2
  [0, 2], [1, 2], [2, 2], [3, 2], [4, 2],
  [5, 2], [6, 2], [7, 2], [8, 2],

  // b = 3
  [0, 3], [1, 3], [2, 3], [3, 3], [4, 3],
  [5, 3], [6, 3], [7, 3],

  // b = 4
  [0, 4], [1, 4], [2, 4], [3, 4], [4, 4],
  [5, 4], [6, 4],

  // b = 5  (maximum — frog makes five hops)
  [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5],
];

/**
 * Fisher-Yates in-place shuffle using the supplied RNG.
 * Returns the same array (mutated) for convenience.
 */
function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generate `count` distinct addition problems for one game.
 *
 * Strategy:
 *   1. Shuffle a copy of PROBLEM_POOL with the supplied RNG.
 *   2. Walk the shuffled pool and pick the first `count` pairs that
 *      don't repeat the immediately preceding (a, b).
 *   3. Fall back to the full pool (pool is large enough) so we always
 *      find `count` non-consecutive pairs.
 *
 * Invariants guaranteed:
 *   - b ∈ [1, MAX_JUMPS]
 *   - a ∈ [0, PAD_MAX - b]  →  a + b ≤ PAD_MAX
 *   - no two consecutive problems share the same (a, b) pair
 *   - deterministic when rng is seeded
 */
export const makeProblems = (
  count: number = ROUNDS_PER_GAME,
  rng: Rng = Math.random,
): FrogProblem[] => {
  // Shuffle a mutable copy so the original pool is unaffected
  const pool = shuffle(
    PROBLEM_POOL.map((pair) => pair as [number, number]),
    rng,
  );

  const result: FrogProblem[] = [];
  let prevA = -1;
  let prevB = -1;

  for (const [a, b] of pool) {
    if (result.length === count) break;
    // Skip consecutive duplicate (a, b) pair
    if (a === prevA && b === prevB) continue;
    prevA = a;
    prevB = b;
    result.push({ a, b, answer: a + b });
  }

  // Safety fallback: if the pool was somehow exhausted (shouldn't happen with
  // the current pool size ≥ 36 >> count=5), re-use the last problem with b+1.
  while (result.length < count) {
    const last = result[result.length - 1];
    const b = last ? Math.min(last.b + 1, MAX_JUMPS) : 1;
    const a = Math.min(last ? last.a : 0, PAD_MAX - b);
    result.push({ a, b, answer: a + b });
  }

  return result;
};

/**
 * Returns true when `targetPad` is exactly one step forward from `frogPosition`.
 * This is the only valid jump — the frog always moves one pad at a time.
 */
export const isValidJump = (frogPosition: number, targetPad: number): boolean =>
  targetPad === frogPosition + 1;

/**
 * Returns true when the frog has reached the answer pad for this problem.
 */
export const isRoundComplete = (frogPosition: number, problem: FrogProblem): boolean =>
  frogPosition === problem.answer;

/**
 * How many forward jumps the frog has made in this round.
 */
export const jumpsMade = (frogPosition: number, problem: FrogProblem): number =>
  frogPosition - problem.a;

/**
 * How many forward jumps remain before the frog reaches the answer.
 */
export const jumpsRemaining = (frogPosition: number, problem: FrogProblem): number =>
  problem.answer - frogPosition;

/**
 * Returns true when all rounds have been completed.
 * `currentRound` is 1-indexed; the game is finished when it exceeds `totalRounds`.
 */
export const isGameComplete = (currentRound: number, totalRounds: number): boolean =>
  currentRound > totalRounds;

/**
 * Returns a short, spoken-style instruction for a problem.
 * Suitable for display alongside the equation for young children.
 * Example: "Start at 3 and hop forward 2 times!"
 */
export const problemInstruction = (problem: FrogProblem): string =>
  `Start at ${problem.a} and hop forward ${problem.b} ${problem.b === 1 ? 'time' : 'times'}!`;
