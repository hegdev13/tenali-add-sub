import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, PlayCircle } from 'lucide-react';
import { WinOverlay } from '../../../components/WinOverlay';
import { PlusOne } from '../../../components/PlusOne';
import { useIdleHint } from '../../../hooks/useIdleHint';
import { useFloats } from '../../../hooks/useFloats';
import { useDelayedFlag } from '../../../hooks/useDelayedFlag';
import { FrogSvg } from './FrogSvg';
import {
  PAD_COUNT,
  ROUNDS_PER_GAME,
  makeProblems,
  isValidJump,
  isRoundComplete,
  jumpsMade,
  isGameComplete,
} from '../logic/frog';
import type { TaskProps } from '../../../topics/types';
import type { FrogProblem } from '../logic/frog';
import './task4-frog-jump.css';
import '../level16.css';

// ── Timing constants ──────────────────────────────────────────────────────────
const JUMP_ANIM_MS = 420;      // matches CSS transition + keyframe duration
const WRONG_FLASH_MS = 380;    // wrong-pad shake duration
const ROUND_ADVANCE_MS = 1400; // total pause before next round starts
const WIN_DELAY_MS = 500;      // delay before WinOverlay fades in

// ── Tutorial step definitions ─────────────────────────────────────────────────
interface TutorialStep {
  text: string;
  highlightPad: number | null;
}

const TUTORIAL_DEMO_A = 2;

const TUTORIAL_STEPS: TutorialStep[] = [
  { text: '🐸 The frog sits on a lily pad. That is the starting number!', highlightPad: TUTORIAL_DEMO_A },
  { text: '👆 Tap the NEXT lily pad to make the frog jump forward!', highlightPad: TUTORIAL_DEMO_A + 1 },
  { text: '🎉 Keep jumping until you reach the answer. Each jump adds 1!', highlightPad: null },
];
const TUTORIAL_STEP_MS = 2200;

// ── Helpers ───────────────────────────────────────────────────────────────────

function padLeftPercent(padIndex: number): number {
  // Pads span from ~2% to ~98% of the pond width (the pad-row is left:2% right:2%)
  // 11 pads, 0-indexed, evenly spaced.
  return (padIndex / (PAD_COUNT - 1)) * 100;
}

function buildFreshGame() {
  const problems = makeProblems();
  return { problems, round: 1, frogPos: problems[0].a };
}

// ── Component ─────────────────────────────────────────────────────────────────

export const Task4FrogJump = ({ onNext }: TaskProps) => {
  // Core game state
  const [problems, setProblems] = useState<FrogProblem[]>(() => makeProblems());
  const [round, setRound] = useState(1);
  const [frogPos, setFrogPos] = useState(() => problems[0]?.a ?? 0);

  // Animation / feedback state
  const [isJumping, setIsJumping] = useState(false);
  const [wrongPad, setWrongPad] = useState<number | null>(null);
  const [correctPad, setCorrectPad] = useState<number | null>(null);
  const [roundWon, setRoundWon] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  // Tutorial state
  const [showTutorial, setShowTutorial] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);

  // Announcement for screen readers
  const [announcement, setAnnouncement] = useState('');

  // Floats for the +1 animation
  const floats = useFloats();

  // Pad element refs (for keyboard arrow navigation)
  const padRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Jump timer ref (for cleanup)
  const jumpTimer = useRef<number | undefined>(undefined);
  const roundTimer = useRef<number | undefined>(undefined);

  // ── Derived values ────────────────────────────────────────────────────────
  const problem = problems[round - 1];
  // We trigger the win overlay once the game is fully complete
  const [gameComplete, setGameComplete] = useState(false);
  const showWin = useDelayedFlag(gameComplete, WIN_DELAY_MS);

  const madeJumps = problem ? jumpsMade(frogPos, problem) : 0;
  const totalJumps = problem ? problem.b : 0;

  // ── Idle hint ─────────────────────────────────────────────────────────────
  const { hint: hintPad, poke, stop: stopHint } = useIdleHint<number>(() => {
    if (!problem || roundWon || gameComplete || showTutorial) return null;
    const next = frogPos + 1;
    return next <= problem.answer ? next : null;
  });

  // ── Tutorial auto-advance ─────────────────────────────────────────────────
  useEffect(() => {
    if (!showTutorial) return;
    if (tutorialStep >= TUTORIAL_STEPS.length - 1) return;
    const t = window.setTimeout(() => {
      setTutorialStep((s) => s + 1);
    }, TUTORIAL_STEP_MS);
    return () => window.clearTimeout(t);
  }, [showTutorial, tutorialStep]);

  const skipTutorial = useCallback(() => {
    setShowTutorial(false);
    setTutorialStep(0);
    poke();
  }, [poke]);

  const replayTutorial = useCallback(() => {
    setTutorialStep(0);
    setShowTutorial(true);
  }, []);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const reset = useCallback(() => {
    window.clearTimeout(jumpTimer.current);
    window.clearTimeout(roundTimer.current);
    const { problems: newProblems, round: newRound, frogPos: newFrogPos } = buildFreshGame();
    setProblems(newProblems);
    setRound(newRound);
    setFrogPos(newFrogPos);
    setIsJumping(false);
    setWrongPad(null);
    setCorrectPad(null);
    setRoundWon(false);
    setCelebrating(false);
    setGameComplete(false);
    floats.clear();
    setAnnouncement('Game reset. ' + `Start at ${newProblems[0].a}, jump ${newProblems[0].b} times.`);
    poke();
  }, [floats, poke]);

  // ── Pad click handler ─────────────────────────────────────────────────────
  const handlePadClick = useCallback((padNum: number) => {
    // Debounce: block during animation, round-won pause, tutorial, or game over
    if (isJumping || roundWon || gameComplete || showTutorial) return;
    if (!problem) return;

    poke(); // reset idle hint timer on any interaction

    if (!isValidJump(frogPos, padNum)) {
      // Wrong tap — flash red, announce
      setWrongPad(padNum);
      const msg =
        padNum < frogPos + 1
          ? 'Already jumped there! Go forward.'
          : 'Too far! Jump one pad at a time.';
      setAnnouncement(msg);
      window.setTimeout(() => setWrongPad(null), WRONG_FLASH_MS);
      return;
    }

    // ── Valid jump ────────────────────────────────────────────────────────
    setIsJumping(true);
    setCorrectPad(padNum);
    floats.add();
    setFrogPos(padNum);

    const newMade = jumpsMade(padNum, problem) + 1; // +1 since we already updated frogPos direction
    setAnnouncement(`Jump! ${padNum}. ${newMade} of ${totalJumps} jumps.`);

    jumpTimer.current = window.setTimeout(() => {
      setIsJumping(false);
      setCorrectPad(null);

      if (isRoundComplete(padNum, problem)) {
        // ── Round complete ────────────────────────────────────────────────
        setCelebrating(true);
        setRoundWon(true);
        setAnnouncement(`Yes! ${problem.a} + ${problem.b} = ${problem.answer}! 🎉`);
        stopHint();

        roundTimer.current = window.setTimeout(() => {
          setCelebrating(false);
          setRoundWon(false);

          const nextRound = round + 1;
          if (isGameComplete(nextRound, ROUNDS_PER_GAME)) {
            // All rounds done!
            setGameComplete(true);
            setAnnouncement('Amazing! You finished all the problems!');
          } else {
            const nextProblem = problems[nextRound - 1];
            setRound(nextRound);
            setFrogPos(nextProblem.a);
            setAnnouncement(`Round ${nextRound}. Start at ${nextProblem.a}, jump ${nextProblem.b} times.`);
            poke();
          }
        }, ROUND_ADVANCE_MS);
      }
    }, JUMP_ANIM_MS + 60);
  }, [
    isJumping, roundWon, gameComplete, showTutorial,
    problem, frogPos, totalJumps,
    round, problems,
    floats, poke, stopHint,
  ]);

  // ── Keyboard: arrow key navigation between pads ───────────────────────────
  const handlePadKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, padNum: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(padNum + 1, PAD_COUNT - 1);
      padRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const prev = Math.max(padNum - 1, 0);
      padRefs.current[prev]?.focus();
    }
  }, []);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      window.clearTimeout(jumpTimer.current);
      window.clearTimeout(roundTimer.current);
    };
  }, []);

  // ── Pad CSS class builder ─────────────────────────────────────────────────
  const padClass = (i: number): string => {
    const classes: string[] = [];
    if (i === wrongPad) classes.push('wrong');
    else if (i === correctPad) classes.push('correct-flash');
    else if (i === frogPos) classes.push('active');
    else if (problem && i < frogPos && i >= problem.a) classes.push('past');
    if (i === hintPad && !roundWon && !gameComplete) classes.push('hint-pulse');
    return classes.join(' ');
  };

  // ── Current tutorial step ─────────────────────────────────────────────────
  const currentTutorialStep = TUTORIAL_STEPS[tutorialStep];

  // ── Equation display ──────────────────────────────────────────────────────
  const equationComplete = problem && isRoundComplete(frogPos, problem);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section className="refresher-card frog-jump-task" id="frog-jump-task">
      <h2 className="task-heading" id="task-4-heading">
        Task 4
      </h2>

      {/* Header: caption + tutorial replay */}
      <div className="frog-jump-header">
        <p className="refresher-caption" id="frog-jump-caption">
          Help the frog jump to the answer!
        </p>
        <button
          id="frog-tutorial-btn"
          className="btn btn-ghost btn-sm frog-tutorial-btn"
          onClick={replayTutorial}
          aria-label="Watch tutorial again"
        >
          <PlayCircle size={14} />
          How to play
        </button>
      </div>

      {/* Problem bar: equation + jump dots */}
      {problem && (
        <div className="frog-problem-bar" id="frog-problem-bar" aria-label="Current problem">
          <div className="frog-equation" id="frog-equation" aria-live="polite">
            {problem.a}
            {' + '}
            {problem.b}
            {' = '}
            {equationComplete
              ? <span className="eq-answer">{problem.answer}</span>
              : <span className="eq-blank" aria-label="answer blank" />
            }
          </div>
          <div className="frog-jumps-info" aria-label={`${madeJumps} of ${totalJumps} jumps made`}>
            <span className="frog-jumps-label">Jumps</span>
            <div className="frog-jump-dots" aria-hidden="true">
              {Array.from({ length: totalJumps }, (_, i) => (
                <span
                  key={i}
                  className={`frog-jump-dot${i < madeJumps ? ' done' : ''}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Controls: reset + round progress */}
      <div className="frog-controls">
        <button
          id="frog-reset-btn"
          className="btn btn-secondary btn-sm"
          onClick={reset}
          aria-label="Reset the game"
        >
          <RotateCcw size={14} />
          {' '}Reset
        </button>
        <div className="frog-round-progress" aria-label={`Round ${round} of ${ROUNDS_PER_GAME}`}>
          {Array.from({ length: ROUNDS_PER_GAME }, (_, i) => {
            const idx = i + 1;
            const cls =
              idx < round ? 'done' :
              idx === round ? 'current' :
              '';
            return <span key={i} className={`frog-round-dot${cls ? ` ${cls}` : ''}`} aria-hidden="true" />;
          })}
        </div>
      </div>

      {/* Pond */}
      <div
        className="frog-pond"
        id="frog-pond"
        role="region"
        aria-label="Frog pond number line"
      >
        {/* Lily pad row */}
        <div className="frog-pad-row" id="frog-pad-row" role="group" aria-label="Lily pads 0 to 10">
          {Array.from({ length: PAD_COUNT }, (_, i) => (
            <button
              key={i}
              id={`frog-pad-${i}`}
              ref={(el) => { padRefs.current[i] = el; }}
              className={`lily-pad ${padClass(i)}`}
              aria-label={`Lily pad ${i}${frogPos === i ? ', frog is here' : ''}`}
              aria-pressed={frogPos === i}
              onClick={() => handlePadClick(i)}
              onKeyDown={(e) => handlePadKeyDown(e, i)}
              disabled={gameComplete}
            >
              {i}
            </button>
          ))}
        </div>

        {/* Frog */}
        <div
          className={`frog-wrapper${isJumping ? ' jumping' : ''}${celebrating ? ' celebrating' : ''}`}
          id="frog-wrapper"
          aria-hidden="true"
          style={{ left: `${padLeftPercent(frogPos)}%` }}
        >
          <FrogSvg size={50} />
        </div>

        {/* +1 floats */}
        {floats.floats.map((f) => (
          <PlusOne key={f.id} onDone={() => floats.remove(f.id)} />
        ))}

        {/* Round won banner */}
        {roundWon && problem && (
          <div className="frog-round-won-banner" aria-hidden="true">
            🎉 {problem.a} + {problem.b} = {problem.answer}!
          </div>
        )}

        {/* Tutorial overlay */}
        {showTutorial && currentTutorialStep && (
          <div className="frog-tutorial-overlay" id="frog-tutorial-overlay" role="dialog" aria-modal="true" aria-label="How to play tutorial">
            <h3>How to play</h3>
            <p className="frog-tutorial-text">{currentTutorialStep.text}</p>

            {/* Mini demo */}
            <div className="frog-tutorial-demo" aria-hidden="true">
              <div className="frog-tutorial-demo-pads">
                {[TUTORIAL_DEMO_A, TUTORIAL_DEMO_A + 1, TUTORIAL_DEMO_A + 2].map((n) => (
                  <div
                    key={n}
                    className={`frog-tutorial-mini-pad${currentTutorialStep.highlightPad === n ? ' demo-active' : ''}`}
                  >
                    {n}
                  </div>
                ))}
              </div>
              <div className="frog-tutorial-frog" aria-hidden="true">
                <FrogSvg size={30} />
              </div>
            </div>

            <div className="frog-tutorial-actions">
              <button
                id="frog-tutorial-skip-btn"
                className="btn btn-primary btn-sm"
                onClick={skipTutorial}
                autoFocus
              >
                Got it! Let&apos;s play
              </button>
            </div>
          </div>
        )}

        {/* Win overlay */}
        {showWin && (
          <WinOverlay
            idPrefix="frog"
            title="Amazing! You hopped through all the problems! 🐸"
            onTryAgain={reset}
            onNext={onNext}
          />
        )}
      </div>

      {/* Accessible live region */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="frog-sr-only"
        id="frog-live-region"
      >
        {announcement}
      </div>
    </section>
  );
};
