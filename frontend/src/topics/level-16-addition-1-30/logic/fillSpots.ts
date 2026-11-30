/** Task 5: Fill the spots — addition with red/yellow groups and answer row. Pure rules, no DOM or React. */

import type { Rng } from './papers';

export const ROUNDS_PER_GAME = 5;
export const MIN_BLOCK_RESERVE = 5;
export const MAX_ANSWER = 10;

export type BlockColor = 'red' | 'yellow';

export interface FillSpotsProblem {
  /** First addend — pre-filled with red blocks in Group 1. */
  a: number;
  /** Second addend — empty slots in Group 2 to fill with yellow blocks. */
  b: number;
  /** a + b — total slots in the answer row. */
  answer: number;
}

export interface LooseSpotBlock {
  id: number;
  color: BlockColor;
  x: number; // centre, % of canvas width
  y: number; // centre, % of canvas height
  rot: number;
}

export type SlotTarget =
  | { zone: 'group2'; index: number }
  | { zone: 'answer'; index: number };

/**
 * Build all valid Class 1 positive-integer addition pairs (a >= 1, b >= 1, a + b <= MAX_ANSWER).
 * Yields 45 distinct combinations with varied addends and orderings (e.g. 3+2, 4+1, 2+6, 1+7).
 */
export const allValidProblems = (): FillSpotsProblem[] => {
  const all: FillSpotsProblem[] = [];
  for (let a = 1; a < MAX_ANSWER; a++) {
    for (let b = 1; a + b <= MAX_ANSWER; b++) {
      all.push({ a, b, answer: a + b });
    }
  }
  return all;
};

function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** Generate `count` distinct addition problems in shuffled order with no session duplicates. */
export const makeFillSpotsProblems = (
  count: number = ROUNDS_PER_GAME,
  rng: Rng = Math.random,
): FillSpotsProblem[] => {
  const pool = shuffle(allValidProblems(), rng);
  return pool.slice(0, Math.min(count, pool.length));
};

/**
 * Place loose red blocks on the lower-left and yellow blocks on the lower-right,
 * matching the reference layout. Always provides at least 5 red and 5 yellow
 * blocks, and enough of each color to complete both Group 2 and the Answer row.
 */
export const makeSpotBlocks = (
  problem: FillSpotsProblem,
  blockSize: number,
  rng: Rng = Math.random,
): LooseSpotBlock[] => {
  const redCount = Math.max(MIN_BLOCK_RESERVE, problem.a);
  const yellowCount = Math.max(MIN_BLOCK_RESERVE, problem.b * 2);

  const blocks: LooseSpotBlock[] = [];
  let nextId = 0;

  const placeGroup = (count: number, color: BlockColor, xMin: number, xMax: number) => {
    for (let i = 0; i < count; i++) {
      let x = (xMin + xMax) / 2;
      let y = 78;
      for (let attempt = 0; attempt < 50; attempt++) {
        x = xMin + rng() * (xMax - xMin);
        y = 65 + rng() * 25;
        const clear = blocks.every(
          (b) => Math.hypot((b.x - x) * 9, (b.y - y) * 4.4) > blockSize + 6,
        );
        if (clear) break;
      }
      blocks.push({
        id: nextId++,
        color,
        x,
        y,
        rot: Math.round(rng() * 44 - 22),
      });
    }
  };

  placeGroup(redCount, 'red', 7, 45);
  placeGroup(yellowCount, 'yellow', 55, 93);

  return blocks;
};

export const countColor = (slots: readonly (BlockColor | null)[], color: BlockColor): number =>
  slots.filter((c) => c === color).length;

/** Total number of blocks currently placed in the answer row. */
export const countAnswerPlaced = (answerSlots: readonly (BlockColor | null)[]): number =>
  answerSlots.filter((c) => c !== null).length;

/** Group 2 only accepts yellow blocks into empty slots. */
export const canPlaceInGroup2 = (
  group2Slots: readonly (BlockColor | null)[],
  index: number,
  color: BlockColor,
): boolean =>
  color === 'yellow' &&
  index >= 0 &&
  index < group2Slots.length &&
  group2Slots[index] === null;

/** Answer row accepts empty slots up to `a` red blocks and `b` yellow blocks. */
export const canPlaceInAnswer = (
  answerSlots: readonly (BlockColor | null)[],
  index: number,
  color: BlockColor,
  problem: FillSpotsProblem,
): boolean => {
  if (index < 0 || index >= answerSlots.length || answerSlots[index] !== null) {
    return false;
  }
  const limit = color === 'red' ? problem.a : problem.b;
  return countColor(answerSlots, color) < limit;
};

/** True when Group 2 has all `b` yellow blocks and the Answer row has `a` red + `b` yellow. */
export const isFillSpotsSolved = (
  group2Slots: readonly (BlockColor | null)[],
  answerSlots: readonly (BlockColor | null)[],
  problem: FillSpotsProblem,
): boolean =>
  group2Slots.length === problem.b &&
  answerSlots.length === problem.answer &&
  countColor(group2Slots, 'yellow') === problem.b &&
  countColor(answerSlots, 'red') === problem.a &&
  countColor(answerSlots, 'yellow') === problem.b;

/** Pick the next empty slot and color for the idle hint hand. */
export const nextHintTarget = (
  group2Slots: readonly (BlockColor | null)[],
  answerSlots: readonly (BlockColor | null)[],
  problem: FillSpotsProblem,
): { color: BlockColor; target: SlotTarget } | null => {
  const g2Empty = group2Slots.findIndex((s) => s === null);
  if (g2Empty !== -1) {
    return { color: 'yellow', target: { zone: 'group2', index: g2Empty } };
  }

  const ansEmpty = answerSlots.findIndex((s) => s === null);
  if (ansEmpty === -1) return null;

  const redNeeded = countColor(answerSlots, 'red') < problem.a;
  if (redNeeded) {
    return { color: 'red', target: { zone: 'answer', index: ansEmpty } };
  }
  if (countColor(answerSlots, 'yellow') < problem.b) {
    return { color: 'yellow', target: { zone: 'answer', index: ansEmpty } };
  }
  return null;
};
