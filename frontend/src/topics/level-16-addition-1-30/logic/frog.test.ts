import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../testing';
import {
  MAX_JUMPS,
  PAD_MAX,
  PAD_MIN,
  ROUNDS_PER_GAME,
  isGameComplete,
  isRoundComplete,
  isValidJump,
  jumpsMade,
  jumpsRemaining,
  makeProblems,
  type FrogProblem,
} from './frog';

// ---------------------------------------------------------------------------
// makeProblems
// ---------------------------------------------------------------------------

describe('makeProblems', () => {
  it('generates the requested number of problems', () => {
    expect(makeProblems(5, seededRng(1))).toHaveLength(5);
    expect(makeProblems(3, seededRng(2))).toHaveLength(3);
    expect(makeProblems(1, seededRng(3))).toHaveLength(1);
  });

  it('defaults to ROUNDS_PER_GAME problems', () => {
    expect(makeProblems(undefined, seededRng(10))).toHaveLength(ROUNDS_PER_GAME);
  });

  it('every problem has b >= 1', () => {
    for (let seed = 1; seed <= 50; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        expect(p.b).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('every problem has b <= MAX_JUMPS', () => {
    for (let seed = 1; seed <= 50; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        expect(p.b).toBeLessThanOrEqual(MAX_JUMPS);
      }
    }
  });

  it('every problem has a >= PAD_MIN', () => {
    for (let seed = 1; seed <= 50; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        expect(p.a).toBeGreaterThanOrEqual(PAD_MIN);
      }
    }
  });

  it('every problem stays within the number line (a + b <= PAD_MAX)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        expect(p.a + p.b).toBeLessThanOrEqual(PAD_MAX);
      }
    }
  });

  it('every problem has answer === a + b', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        expect(p.answer).toBe(p.a + p.b);
      }
    }
  });

  it('no two consecutive problems are identical (a, b pair)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const problems = makeProblems(ROUNDS_PER_GAME, seededRng(seed));
      for (let i = 1; i < problems.length; i++) {
        const prev = problems[i - 1];
        const curr = problems[i];
        // They must differ in at least one of a or b
        expect(curr.a === prev.a && curr.b === prev.b).toBe(false);
      }
    }
  });

  it('is repeatable with the same seed', () => {
    expect(makeProblems(5, seededRng(42))).toEqual(makeProblems(5, seededRng(42)));
  });

  it('produces different results with different seeds', () => {
    const a = makeProblems(5, seededRng(1));
    const b = makeProblems(5, seededRng(999));
    // Very unlikely to be identical across all five
    expect(a).not.toEqual(b);
  });
});

// ---------------------------------------------------------------------------
// isValidJump
// ---------------------------------------------------------------------------

describe('isValidJump', () => {
  it('accepts the next pad (position + 1)', () => {
    expect(isValidJump(3, 4)).toBe(true);
    expect(isValidJump(0, 1)).toBe(true);
    expect(isValidJump(9, 10)).toBe(true);
  });

  it('rejects jumping backward', () => {
    expect(isValidJump(3, 2)).toBe(false);
    expect(isValidJump(3, 0)).toBe(false);
  });

  it('rejects jumping more than one step forward', () => {
    expect(isValidJump(3, 5)).toBe(false);
    expect(isValidJump(3, 10)).toBe(false);
  });

  it('rejects staying on the same pad', () => {
    expect(isValidJump(3, 3)).toBe(false);
    expect(isValidJump(0, 0)).toBe(false);
  });

  it('rejects negative target pads', () => {
    expect(isValidJump(0, -1)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// isRoundComplete
// ---------------------------------------------------------------------------

describe('isRoundComplete', () => {
  const p: FrogProblem = { a: 3, b: 2, answer: 5 };

  it('is complete when frog reaches the answer pad', () => {
    expect(isRoundComplete(5, p)).toBe(true);
  });

  it('is not complete before the frog reaches the answer', () => {
    expect(isRoundComplete(3, p)).toBe(false);
    expect(isRoundComplete(4, p)).toBe(false);
  });

  it('works for a one-jump round', () => {
    const oneJump: FrogProblem = { a: 7, b: 1, answer: 8 };
    expect(isRoundComplete(7, oneJump)).toBe(false);
    expect(isRoundComplete(8, oneJump)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// jumpsMade / jumpsRemaining
// ---------------------------------------------------------------------------

describe('jumpsMade', () => {
  it('is 0 at the start of a round', () => {
    const p: FrogProblem = { a: 3, b: 4, answer: 7 };
    expect(jumpsMade(3, p)).toBe(0);
  });

  it('counts correctly mid-round', () => {
    const p: FrogProblem = { a: 3, b: 4, answer: 7 };
    expect(jumpsMade(5, p)).toBe(2);
    expect(jumpsMade(6, p)).toBe(3);
  });

  it('equals b at the end of a round', () => {
    const p: FrogProblem = { a: 3, b: 4, answer: 7 };
    expect(jumpsMade(7, p)).toBe(4);
  });
});

describe('jumpsRemaining', () => {
  it('equals b at the start of a round', () => {
    const p: FrogProblem = { a: 3, b: 2, answer: 5 };
    expect(jumpsRemaining(3, p)).toBe(2);
  });

  it('counts correctly mid-round', () => {
    const p: FrogProblem = { a: 3, b: 4, answer: 7 };
    expect(jumpsRemaining(5, p)).toBe(2);
    expect(jumpsRemaining(6, p)).toBe(1);
  });

  it('is 0 when the round is complete', () => {
    const p: FrogProblem = { a: 3, b: 2, answer: 5 };
    expect(jumpsRemaining(5, p)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// isGameComplete
// ---------------------------------------------------------------------------

describe('isGameComplete', () => {
  it('is not complete during the first round', () => {
    expect(isGameComplete(1, 5)).toBe(false);
  });

  it('is not complete on the last round', () => {
    expect(isGameComplete(5, 5)).toBe(false);
  });

  it('is complete when currentRound exceeds totalRounds', () => {
    expect(isGameComplete(6, 5)).toBe(true);
  });

  it('works with any total', () => {
    expect(isGameComplete(4, 3)).toBe(true);
    expect(isGameComplete(3, 3)).toBe(false);
  });
});
