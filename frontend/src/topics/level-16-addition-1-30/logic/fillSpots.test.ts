import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../testing';
import {
  MAX_ANSWER,
  MIN_BLOCK_RESERVE,
  ROUNDS_PER_GAME,
  allValidProblems,
  canPlaceInAnswer,
  canPlaceInGroup2,
  countAnswerPlaced,
  countColor,
  isFillSpotsSolved,
  makeFillSpotsProblems,
  makeSpotBlocks,
  nextHintTarget,
  spotBlockDistance,
  type BlockColor,
  type FillSpotsProblem,
} from './fillSpots';

describe('allValidProblems & makeFillSpotsProblems', () => {
  it('enumerates all 45 positive-integer pairs with a + b <= 10', () => {
    const all = allValidProblems();
    expect(all).toHaveLength(45);
    for (const p of all) {
      expect(p.a).toBeGreaterThanOrEqual(1);
      expect(p.b).toBeGreaterThanOrEqual(1);
      expect(p.answer).toBe(p.a + p.b);
      expect(p.answer).toBeLessThanOrEqual(MAX_ANSWER);
    }
  });

  it('generates ROUNDS_PER_GAME unique problems with valid totals and positive addends', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const problems = makeFillSpotsProblems(undefined, seededRng(seed));
      expect(problems).toHaveLength(ROUNDS_PER_GAME);
      const keys = new Set(problems.map((p) => `${p.a}+${p.b}`));
      expect(keys.size).toBe(ROUNDS_PER_GAME);
      for (const p of problems) {
        expect(p.a).toBeGreaterThanOrEqual(1);
        expect(p.b).toBeGreaterThanOrEqual(1);
        expect(p.answer).toBe(p.a + p.b);
        expect(p.answer).toBeLessThanOrEqual(MAX_ANSWER);
      }
    }
  });

  it('is deterministic for a given seed and varies across seeds (reset/try-again)', () => {
    expect(makeFillSpotsProblems(5, seededRng(7))).toEqual(makeFillSpotsProblems(5, seededRng(7)));
    expect(makeFillSpotsProblems(5, seededRng(1))).not.toEqual(makeFillSpotsProblems(5, seededRng(99)));
  });

  it('supports varied addends and orderings across sessions (e.g. a < b and a > b)', () => {
    const seen = new Set<string>();
    let hasAGreater = false;
    let hasBGreater = false;
    for (let seed = 1; seed <= 20; seed++) {
      for (const p of makeFillSpotsProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        seen.add(`${p.a}+${p.b}`);
        if (p.a > p.b) hasAGreater = true;
        if (p.b > p.a) hasBGreater = true;
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    expect(hasAGreater).toBe(true);
    expect(hasBGreater).toBe(true);
  });
});

describe('makeSpotBlocks & dynamic slot counts', () => {
  it('places 5 red (left) and 5 yellow (right) blocks for 3 + 2 = 5', () => {
    const p: FillSpotsProblem = { a: 3, b: 2, answer: 5 };
    const blocks = makeSpotBlocks(p, 44, seededRng(42));
    const red = blocks.filter((b) => b.color === 'red');
    const yellow = blocks.filter((b) => b.color === 'yellow');

    expect(red).toHaveLength(MIN_BLOCK_RESERVE);
    expect(yellow).toHaveLength(MIN_BLOCK_RESERVE);
    expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);

    for (const b of red) {
      expect(b.x).toBeGreaterThanOrEqual(7);
      expect(b.x).toBeLessThanOrEqual(45);
      expect(b.y).toBeGreaterThanOrEqual(65);
      expect(b.y).toBeLessThanOrEqual(90);
    }
    for (const b of yellow) {
      expect(b.x).toBeGreaterThanOrEqual(55);
      expect(b.x).toBeLessThanOrEqual(93);
      expect(b.y).toBeGreaterThanOrEqual(65);
      expect(b.y).toBeLessThanOrEqual(90);
    }
  });

  it('scales available red and yellow blocks dynamically for larger addends (e.g. 2 + 6 = 8, 6 + 4 = 10)', () => {
    const p1: FillSpotsProblem = { a: 2, b: 6, answer: 8 };
    const b1 = makeSpotBlocks(p1, 44, seededRng(5));
    expect(b1.filter((b) => b.color === 'red')).toHaveLength(5);
    expect(b1.filter((b) => b.color === 'yellow')).toHaveLength(12);

    const p2: FillSpotsProblem = { a: 6, b: 4, answer: 10 };
    const b2 = makeSpotBlocks(p2, 44, seededRng(11));
    expect(b2.filter((b) => b.color === 'red')).toHaveLength(6);
    expect(b2.filter((b) => b.color === 'yellow')).toHaveLength(8);
  });

  it('never overlaps any pair of blocks across all 45 valid problems (including 10+ yellow blocks)', () => {
    const blockSize = 44;
    const minDist = blockSize + 6;
    for (const problem of allValidProblems()) {
      for (const seed of [1, 7, 42, 99]) {
        const blocks = makeSpotBlocks(problem, blockSize, seededRng(seed));
        for (let i = 0; i < blocks.length; i++) {
          for (let j = i + 1; j < blocks.length; j++) {
            expect(
              spotBlockDistance(blocks[i], blocks[j]),
              `Overlap for ${problem.a}+${problem.b} seed=${seed}`,
            ).toBeGreaterThan(minDist);
          }
        }
      }
    }
  });

  it('never overlaps even with a degenerate constant RNG (stress-testing fallback placement)', () => {
    const blockSize = 44;
    const minDist = blockSize + 6;
    // Constant RNG forces all random attempts to the exact same coordinate
    const constantRng = () => 0.5;
    const hardProblem: FillSpotsProblem = { a: 5, b: 5, answer: 10 }; // 5 red + 10 yellow
    const blocks = makeSpotBlocks(hardProblem, blockSize, constantRng);

    expect(blocks.filter((b) => b.color === 'red')).toHaveLength(5);
    expect(blocks.filter((b) => b.color === 'yellow')).toHaveLength(10);
    expect(new Set(blocks.map((b) => b.id)).size).toBe(15);

    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        expect(spotBlockDistance(blocks[i], blocks[j])).toBeGreaterThan(minDist);
      }
    }
  });

  it('never creates overlaps when blockSize exceeds physical capacity (failed-placement regression)', () => {
    const oversizedBlock = 200;
    const minDist = oversizedBlock + 6;
    const p: FillSpotsProblem = { a: 5, b: 5, answer: 10 };
    const blocks = makeSpotBlocks(p, oversizedBlock, seededRng(3));

    // Fewer than requested blocks may fit, but zero pairs may overlap
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    expect(blocks.length).toBeLessThan(15);
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        expect(spotBlockDistance(blocks[i], blocks[j])).toBeGreaterThan(minDist);
      }
    }
  });
});

describe('slot placement rules & live counter', () => {
  const p: FillSpotsProblem = { a: 2, b: 6, answer: 8 };

  it('countAnswerPlaced starts at 0 and tracks answer-row placements accurately', () => {
    const ans: (BlockColor | null)[] = Array.from({ length: p.answer }, () => null);
    expect(countAnswerPlaced(ans)).toBe(0);

    ans[0] = 'red';
    expect(countAnswerPlaced(ans)).toBe(1);

    ans[3] = 'yellow';
    expect(countAnswerPlaced(ans)).toBe(2);

    const full: (BlockColor | null)[] = ['red', 'red', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow'];
    expect(countAnswerPlaced(full)).toBe(p.answer);
  });

  it('group 2 accepts yellow only into empty slots', () => {
    const g2: (BlockColor | null)[] = [null, 'yellow'];
    expect(canPlaceInGroup2(g2, 0, 'yellow')).toBe(true);
    expect(canPlaceInGroup2(g2, 0, 'red')).toBe(false);
    expect(canPlaceInGroup2(g2, 1, 'yellow')).toBe(false);
    expect(canPlaceInGroup2(g2, -1, 'yellow')).toBe(false);
    expect(canPlaceInGroup2(g2, 2, 'yellow')).toBe(false);
  });

  it('answer row accepts up to a red and b yellow blocks in empty slots', () => {
    const ans: (BlockColor | null)[] = ['red', 'red', 'yellow', null, null, null, null, null];
    expect(countColor(ans, 'red')).toBe(2);
    expect(countColor(ans, 'yellow')).toBe(1);

    // 3rd red rejected, 2nd yellow accepted
    expect(canPlaceInAnswer(ans, 3, 'red', p)).toBe(false);
    expect(canPlaceInAnswer(ans, 3, 'yellow', p)).toBe(true);
    // Already filled slot rejected
    expect(canPlaceInAnswer(ans, 0, 'yellow', p)).toBe(false);
  });

  it('isFillSpotsSolved only returns true when group 2 and answer row are both complete', () => {
    const g2Full: (BlockColor | null)[] = Array.from({ length: p.b }, () => 'yellow');
    const g2Partial: (BlockColor | null)[] = ['yellow', 'yellow', null, 'yellow', 'yellow', 'yellow'];
    const ansFull: (BlockColor | null)[] = ['red', 'red', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow'];
    const ansPartial: (BlockColor | null)[] = ['red', 'red', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow', null];

    expect(isFillSpotsSolved(g2Partial, ansFull, p)).toBe(false);
    expect(isFillSpotsSolved(g2Full, ansPartial, p)).toBe(false);
    expect(isFillSpotsSolved(g2Full, ansFull, p)).toBe(true);
  });

  it('nextHintTarget guides group 2 yellow first, then answer red, then answer yellow', () => {
    const g2Empty: (BlockColor | null)[] = [null, null, null, null, null, null];
    const g2Full: (BlockColor | null)[] = ['yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow'];
    const ansEmpty: (BlockColor | null)[] = Array.from({ length: 8 }, () => null);
    const ansRedDone: (BlockColor | null)[] = ['red', 'red', null, null, null, null, null, null];
    const ansFull: (BlockColor | null)[] = ['red', 'red', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow'];

    expect(nextHintTarget(g2Empty, ansEmpty, p)).toEqual({
      color: 'yellow',
      target: { zone: 'group2', index: 0 },
    });
    expect(nextHintTarget(g2Full, ansEmpty, p)).toEqual({
      color: 'red',
      target: { zone: 'answer', index: 0 },
    });
    expect(nextHintTarget(g2Full, ansRedDone, p)).toEqual({
      color: 'yellow',
      target: { zone: 'answer', index: 2 },
    });
    expect(nextHintTarget(g2Full, ansFull, p)).toBeNull();
  });
});
