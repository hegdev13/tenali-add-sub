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

const Y_MIN = 65;
const Y_MAX = 90;
const X_SCALE = 9;
const Y_SCALE = 4.4;
const CLEARANCE_PAD = 6;

/** Pixel-scaled distance between two loose blocks on the playground. */
export const spotBlockDistance = (
  a: Pick<LooseSpotBlock, 'x' | 'y'>,
  b: Pick<LooseSpotBlock, 'x' | 'y'>,
): number => Math.hypot((a.x - b.x) * X_SCALE, (a.y - b.y) * Y_SCALE);

const isClearOf = (
  x: number,
  y: number,
  existing: readonly Pick<LooseSpotBlock, 'x' | 'y'>[],
  minDist: number,
): boolean => existing.every((b) => spotBlockDistance(b, { x, y }) > minDist);

/**
 * Build a deterministic, evenly-spaced grid of non-overlapping candidate points
 * within [xMin, xMax] × [Y_MIN, Y_MAX], then shuffle them with `rng`.
 */
const buildShuffledGrid = (
  xMin: number,
  xMax: number,
  minDist: number,
  rng: Rng,
): Array<{ x: number; y: number }> => {
  const minDx = (minDist + 1) / X_SCALE;
  const minDy = (minDist + 1) / Y_SCALE;
  const cols = Math.max(1, Math.floor((xMax - xMin) / minDx) + 1);
  const rows = Math.max(1, Math.floor((Y_MAX - Y_MIN) / minDy) + 1);
  const dx = cols > 1 ? (xMax - xMin) / (cols - 1) : 0;
  const dy = rows > 1 ? (Y_MAX - Y_MIN) / (rows - 1) : 0;

  const points: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < rows; r++) {
    const y = rows > 1 ? Y_MIN + r * dy : (Y_MIN + Y_MAX) / 2;
    for (let c = 0; c < cols; c++) {
      const x = cols > 1 ? xMin + c * dx : (xMin + xMax) / 2;
      points.push({ x, y });
    }
  }
  return shuffle(points, rng);
};

/**
 * Place loose red blocks on the lower-left and yellow blocks on the lower-right,
 * matching the reference layout. Always provides at least 5 red and 5 yellow
 * blocks, and enough of each color to complete both Group 2 and the Answer row.
 * Guarantees no two blocks overlap (distance > blockSize + 6).
 */
export const makeSpotBlocks = (
  problem: FillSpotsProblem,
  blockSize: number,
  rng: Rng = Math.random,
): LooseSpotBlock[] => {
  const redCount = Math.max(MIN_BLOCK_RESERVE, problem.a);
  const yellowCount = Math.max(MIN_BLOCK_RESERVE, problem.b * 2);
  const minDist = blockSize + CLEARANCE_PAD;

  const blocks: LooseSpotBlock[] = [];
  let nextId = 0;

  const placeGroup = (count: number, color: BlockColor, xMin: number, xMax: number) => {
    const placed: LooseSpotBlock[] = [];

    const makeBlock = (x: number, y: number): LooseSpotBlock => ({
      id: nextId++,
      color,
      x,
      y,
      rot: Math.round(rng() * 44 - 22),
    });

    let jammed = false;
    for (let i = 0; i < count; i++) {
      let chosen: { x: number; y: number } | null = null;

      // 1. Random scattered placement
      for (let attempt = 0; attempt < 60; attempt++) {
        const x = xMin + rng() * (xMax - xMin);
        const y = Y_MIN + rng() * (Y_MAX - Y_MIN);
        if (isClearOf(x, y, [...blocks, ...placed], minDist)) {
          chosen = { x, y };
          break;
        }
      }

      // 2. Fallback: scan a fine candidate grid inside [xMin, xMax] × [Y_MIN, Y_MAX]
      if (!chosen) {
        const stepX = Math.max(1, (minDist * 0.5) / X_SCALE);
        const stepY = Math.max(1.5, (minDist * 0.5) / Y_SCALE);
        const fineCandidates: Array<{ x: number; y: number }> = [];
        for (let y = Y_MIN; y <= Y_MAX + 0.001; y += stepY) {
          for (let x = xMin; x <= xMax + 0.001; x += stepX) {
            fineCandidates.push({ x: Math.min(x, xMax), y: Math.min(y, Y_MAX) });
          }
        }
        shuffle(fineCandidates, rng);
        for (const cand of fineCandidates) {
          if (isClearOf(cand.x, cand.y, [...blocks, ...placed], minDist)) {
            chosen = cand;
            break;
          }
        }
      }

      if (!chosen) {
        jammed = true;
        break;
      }
      placed.push(makeBlock(chosen.x, chosen.y));
    }

    // 3. Guaranteed non-overlapping fallback if random packing jammed the region:
    // re-pack this group onto a shuffled grid with spacing > minDist.
    // Never append a block that fails `isClearOf` — stop safely if capacity is exhausted.
    if (jammed) {
      placed.length = 0;
      const grid = buildShuffledGrid(xMin, xMax, minDist, rng);
      for (let i = 0; i < count; i++) {
        const slot = grid.find((pt) => isClearOf(pt.x, pt.y, [...blocks, ...placed], minDist));
        if (!slot) break;
        placed.push(makeBlock(slot.x, slot.y));
      }
    }

    blocks.push(...placed);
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
