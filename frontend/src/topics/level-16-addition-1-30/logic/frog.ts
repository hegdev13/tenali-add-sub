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
 * Generate `count` distinct addition problems for one game.
 *
 * Constraints enforced:
 *   - a ∈ [0, PAD_MAX - 1]   (at least one jump possible)
 *   - b ∈ [1, MAX_JUMPS]     (at least one jump, at most 5)
 *   - a + b ≤ PAD_MAX        (stays on the number line)
 *   - no two *consecutive* problems share the same (a, b) pair
 */
export const makeProblems = (
  count: number = ROUNDS_PER_GAME,
  rng: Rng = Math.random,
): FrogProblem[] => {
  const result: FrogProblem[] = [];
  let prevA = -1;
  let prevB = -1;

  for (let i = 0; i < count; i++) {
    let a: number;
    let b: number;
    let attempts = 0;

    do {
      // b first so we can constrain a correctly
      b = 1 + Math.floor(rng() * MAX_JUMPS); // 1..MAX_JUMPS
      const maxA = PAD_MAX - b;              // ensures a + b <= PAD_MAX
      a = Math.floor(rng() * (maxA + 1));   // 0..maxA
      attempts++;
    } while (a === prevA && b === prevB && attempts < 100);

    prevA = a;
    prevB = b;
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
