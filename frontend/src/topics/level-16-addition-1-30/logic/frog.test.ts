import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../testing';
import {
  MAX_JUMPS,
  PAD_MAX,
  PAD_MIN,
  PROBLEM_POOL,
  ROUNDS_PER_GAME,
  isGameComplete,
  isRoundComplete,
  isValidJump,
  jumpsMade,
  jumpsRemaining,
  makeProblems,
  problemInstruction,
  type FrogProblem,
} from './frog';

// ---------------------------------------------------------------------------
// PROBLEM_POOL invariants
// ---------------------------------------------------------------------------

describe('PROBLEM_POOL', () => {
  it('contains only pairs where b >= 1', () => {
    for (const [, b] of PROBLEM_POOL) {
      expect(b).toBeGreaterThanOrEqual(1);
    }
  });

  it('contains only pairs where b <= MAX_JUMPS', () => {
    for (const [, b] of PROBLEM_POOL) {
      expect(b).toBeLessThanOrEqual(MAX_JUMPS);
    }
  });

  it('contains only pairs where a >= PAD_MIN', () => {
    for (const [a] of PROBLEM_POOL) {
      expect(a).toBeGreaterThanOrEqual(PAD_MIN);
    }
  });

  it('contains only pairs where a + b <= PAD_MAX', () => {
    for (const [a, b] of PROBLEM_POOL) {
      expect(a + b).toBeLessThanOrEqual(PAD_MAX);
    }
  });

  it('covers every b value from 1 to MAX_JUMPS', () => {
    for (let b = 1; b <= MAX_JUMPS; b++) {
      const found = PROBLEM_POOL.some(([, pb]) => pb === b);
      expect(found, `No pair with b=${b} in pool`).toBe(true);
    }
  });

  it('covers every starting pad a from 0 to 9 at least once', () => {
    for (let a = 0; a <= PAD_MAX - 1; a++) {
      const found = PROBLEM_POOL.some(([pa]) => pa === a);
      expect(found, `No pair with a=${a} in pool`).toBe(true);
    }
  });

  it('is large enough to always supply ROUNDS_PER_GAME non-consecutive pairs', () => {
    // Pool must have at least ROUNDS_PER_GAME + 1 entries so we can always
    // skip one consecutive duplicate and still have enough.
    expect(PROBLEM_POOL.length).toBeGreaterThan(ROUNDS_PER_GAME);
  });
});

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

  // ── Variety tests ─────────────────────────────────────────────────────────

  it('across many games, every b value from 1 to MAX_JUMPS appears at least once', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        seen.add(p.b);
      }
    }
    for (let b = 1; b <= MAX_JUMPS; b++) {
      expect(seen.has(b), `b=${b} never appeared in 30 games`).toBe(true);
    }
  });

  it('across many games, every starting pad a from 0 to 9 appears at least once', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      for (const p of makeProblems(ROUNDS_PER_GAME, seededRng(seed))) {
        seen.add(p.a);
      }
    }
    for (let a = 0; a <= PAD_MAX - 1; a++) {
      expect(seen.has(a), `a=${a} never appeared in 30 games`).toBe(true);
    }
  });

  it('a single game of 5 rounds has at least 3 distinct (a, b) pairs', () => {
    // Ensures one game is not trivially repetitive
    for (let seed = 1; seed <= 50; seed++) {
      const problems = makeProblems(ROUNDS_PER_GAME, seededRng(seed));
      const distinct = new Set(problems.map((p) => `${p.a}+${p.b}`));
      expect(distinct.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('two consecutive games produce different first problems most of the time', () => {
    // Not a strict requirement but confirms re-shuffling is working.
    // Compare 20 pairs of adjacent seeds; at least 15 should differ.
    let diffCount = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const g1 = makeProblems(ROUNDS_PER_GAME, seededRng(seed));
      const g2 = makeProblems(ROUNDS_PER_GAME, seededRng(seed + 1));
      if (g1[0].a !== g2[0].a || g1[0].b !== g2[0].b) diffCount++;
    }
    expect(diffCount).toBeGreaterThanOrEqual(15);
  });
});

// ---------------------------------------------------------------------------
// problemInstruction
// ---------------------------------------------------------------------------

describe('problemInstruction', () => {
  it('uses plural "times" when b > 1', () => {
    const p: FrogProblem = { a: 3, b: 2, answer: 5 };
    expect(problemInstruction(p)).toBe('Start at 3 and hop forward 2 times!');
  });

  it('uses singular "time" when b === 1', () => {
    const p: FrogProblem = { a: 7, b: 1, answer: 8 };
    expect(problemInstruction(p)).toBe('Start at 7 and hop forward 1 time!');
  });

  it('works for starting pad 0', () => {
    const p: FrogProblem = { a: 0, b: 4, answer: 4 };
    expect(problemInstruction(p)).toBe('Start at 0 and hop forward 4 times!');
  });

  it('works for maximum b', () => {
    const p: FrogProblem = { a: 5, b: 5, answer: 10 };
    expect(problemInstruction(p)).toBe('Start at 5 and hop forward 5 times!');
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
