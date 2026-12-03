import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  problemInstruction,
} from '../logic/frog';
import type { TaskProps } from '../../../topics/types';
import type { FrogProblem } from '../logic/frog';
import './task4-frog-jump.css';
import '../level16.css';

// ── Timing constants ──────────────────────────────────────────────────────────
const JUMP_SETTLE_MS = 460;   // matches 420ms CSS transition + frogArcUp settle
const WRONG_FLASH_MS = 350;
const CELEBRATE_MS   = 960;   // matches 3 × 320ms vertical hops in CSS
const BANNER_MS      = 4500;  // round-won banner pause after celebration
const WIN_DELAY_MS   = 450;

// ── Tutorial ──────────────────────────────────────────────────────────────────
interface TutorialStep { text: string; highlightPad: number | null; }

const TUTORIAL_DEMO_A = 2;
const TUTORIAL_STEPS: TutorialStep[] = [
  { text: '🐸 The frog sits on its starting lily pad!',                           highlightPad: TUTORIAL_DEMO_A     },
  { text: '👆 Tap the NEXT pad to make the frog jump forward one step!',          highlightPad: TUTORIAL_DEMO_A + 1 },
  { text: '🎉 Keep jumping until you reach the answer. Each jump adds 1!',         highlightPad: null                },
];
const TUTORIAL_STEP_MS = 2200;

// ── Fresh-game helper ─────────────────────────────────────────────────────────
function buildFreshGame() {
  const problems = makeProblems();
  return { problems, round: 1, frogPos: problems[0].a };
}

// ── Component ─────────────────────────────────────────────────────────────────
export const Task4FrogJump = ({ onNext }: TaskProps) => {
  // Core game state
  const [problems, setProblems]       = useState<FrogProblem[]>(() => makeProblems());
  const [round,    setRound]           = useState(1);
  const [frogPos,  setFrogPos]         = useState(() => problems[0]?.a ?? 0);

  // Animation / feedback state
  const [isJumping,   setIsJumping]   = useState(false);
  const [wrongPad,    setWrongPad]    = useState<number | null>(null);
  const [correctPad,  setCorrectPad]  = useState<number | null>(null);
  const [roundWon,    setRoundWon]    = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);

  // Tutorial state
  const [showTutorial, setShowTutorial] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);

  // Screen-reader announcements
  const [announcement, setAnnouncement] = useState('');

  // +1 floats
  const floats = useFloats();

  // Pad element refs (keyboard navigation + position measurement)
  const padRefs  = useRef<(HTMLButtonElement | null)[]>([]);
  const pondRef  = useRef<HTMLDivElement>(null);

  // Frog left position in pond-relative pixels (measured from pad centres)
  const [frogLeft, setFrogLeft] = useState<number | null>(null);

  // Timer refs
  const jumpTimer      = useRef<number | undefined>(undefined);
  const celebrateTimer = useRef<number | undefined>(undefined);
  const roundTimer     = useRef<number | undefined>(undefined);
  const wrongTimer     = useRef<number | undefined>(undefined);

  const clearAllTimers = useCallback(() => {
    window.clearTimeout(jumpTimer.current);
    window.clearTimeout(celebrateTimer.current);
    window.clearTimeout(roundTimer.current);
    window.clearTimeout(wrongTimer.current);
  }, []);

  // ── Measure pad centres and update frog position ──────────────────────────
  const measureFrogLeft = useCallback((padIndex: number) => {
    const pond = pondRef.current;
    const pad  = padRefs.current[padIndex];
    if (!pond || !pad) return;
    // Prefer layout offsets (immune to CSS scale/shake transforms); fall back to rect
    if (pad.offsetWidth > 0) {
      const rowOffset = pad.parentElement ? pad.parentElement.offsetLeft : 0;
      setFrogLeft(rowOffset + pad.offsetLeft + pad.offsetWidth / 2);
      return;
    }
    const pondRect = pond.getBoundingClientRect();
    const padRect  = pad.getBoundingClientRect();
    setFrogLeft((padRect.left + padRect.width / 2) - pondRect.left);
  }, []);

  // Re-measure whenever frogPos changes (after layout)
  useLayoutEffect(() => {
    measureFrogLeft(frogPos);
  }, [frogPos, measureFrogLeft]);

  // Re-measure on pond or window resize so the frog stays centred on its pad
  useEffect(() => {
    const onResize = () => measureFrogLeft(frogPos);
    window.addEventListener('resize', onResize, { passive: true });
    const pond = pondRef.current;
    const observer =
      pond && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(onResize)
        : null;
    if (pond && observer) observer.observe(pond);
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [frogPos, measureFrogLeft]);

  // ── Derived values ────────────────────────────────────────────────────────
  const problem    = problems[round - 1];
  const showWin    = useDelayedFlag(gameComplete, WIN_DELAY_MS);
  const madeJumps  = problem ? jumpsMade(frogPos, problem) : 0;
  const totalJumps = problem ? problem.b : 0;

  // ── Idle hint ─────────────────────────────────────────────────────────────
  const { hint: hintPad, poke, stop: stopHint } = useIdleHint<number>(() => {
    if (!problem || celebrating || roundWon || gameComplete || showTutorial) return null;
    const next = frogPos + 1;
    return next <= problem.answer ? next : null;
  });

  // ── Tutorial auto-advance ─────────────────────────────────────────────────
  useEffect(() => {
    if (!showTutorial || tutorialStep >= TUTORIAL_STEPS.length - 1) return;
    const t = window.setTimeout(() => setTutorialStep((s) => s + 1), TUTORIAL_STEP_MS);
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
    clearAllTimers();
    const { problems: p, round: r, frogPos: fp } = buildFreshGame();
    setProblems(p);
    setRound(r);
    setFrogPos(fp);
    setIsJumping(false);
    setWrongPad(null);
    setCorrectPad(null);
    setRoundWon(false);
    setCelebrating(false);
    setGameComplete(false);
    floats.clear();
    setAnnouncement(`Game reset. ${problemInstruction(p[0])}`);
    poke();
  }, [clearAllTimers, floats, poke]);

  // ── Pad click handler ─────────────────────────────────────────────────────
  const handlePadClick = useCallback((padNum: number) => {
    if (isJumping || celebrating || roundWon || gameComplete || showTutorial || !problem) return;
    poke();

    if (!isValidJump(frogPos, padNum)) {
      setWrongPad(padNum);
      setAnnouncement(
        padNum < frogPos + 1
          ? 'Already jumped there! Go forward.'
          : 'Too far! Jump one pad at a time.',
      );
      window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongPad(null), WRONG_FLASH_MS);
      return;
    }

    // ── Valid jump ────────────────────────────────────────────────────────
    setIsJumping(true);
    setCorrectPad(padNum);
    floats.add();
    setFrogPos(padNum);   // triggers useLayoutEffect → measureFrogLeft

    const made = jumpsMade(padNum, problem);
    setAnnouncement(`Jump to ${padNum}! ${made} of ${totalJumps}.`);

    jumpTimer.current = window.setTimeout(() => {
      setIsJumping(false);
      setCorrectPad(null);

      if (isRoundComplete(padNum, problem)) {
        // 1. Frog has landed at centre of final pad → celebrate with vertical hops in place
        setCelebrating(true);
        stopHint();

        // 2. After vertical celebration hops finish, reveal success banner
        celebrateTimer.current = window.setTimeout(() => {
          setCelebrating(false);
          setRoundWon(true);
          setAnnouncement(`Yes! ${problem.a} + ${problem.b} = ${problem.answer}! 🎉`);

          // 3. After banner displays, advance to next round or complete game
          roundTimer.current = window.setTimeout(() => {
            setRoundWon(false);
            const nextRound = round + 1;
            if (isGameComplete(nextRound, ROUNDS_PER_GAME)) {
              setGameComplete(true);
              setAnnouncement('Amazing! You finished all the problems!');
            } else {
              const nextProblem = problems[nextRound - 1];
              setRound(nextRound);
              setFrogPos(nextProblem.a);
              setAnnouncement(`Round ${nextRound}. ${problemInstruction(nextProblem)}`);
              poke();
            }
          }, BANNER_MS);
        }, CELEBRATE_MS);
      }
    }, JUMP_SETTLE_MS);
  }, [
    isJumping, celebrating, roundWon, gameComplete, showTutorial,
    problem, frogPos, totalJumps,
    round, problems,
    floats, poke, stopHint,
  ]);

  // ── Keyboard: arrow keys move focus between pads ──────────────────────────
  const handlePadKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, padNum: number) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        padRefs.current[Math.min(padNum + 1, PAD_COUNT - 1)]?.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        padRefs.current[Math.max(padNum - 1, 0)]?.focus();
      }
    },
    [],
  );

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => () => {
    clearAllTimers();
  }, [clearAllTimers]);

  // ── Pad CSS classes ───────────────────────────────────────────────────────
  const padClass = (i: number): string => {
    const c: string[] = [];
    if      (i === wrongPad)                           c.push('wrong');
    else if (i === correctPad)                         c.push('correct-flash');
    else if (i === frogPos)                            c.push('active');
    else if (problem && i < frogPos && i >= problem.a) c.push('past');
    if (problem && (celebrating || roundWon) && i === problem.answer) {
      c.push('answer-glow');
    }
    if (i === hintPad && !celebrating && !roundWon && !gameComplete) c.push('hint-pulse');
    return c.join(' ');
  };

  const currentTutorialStep = TUTORIAL_STEPS[tutorialStep];
  const equationComplete    = problem && isRoundComplete(frogPos, problem);

  // ── Frog style: left is in px so it tracks exact pad centres ─────────────
  const frogStyle: React.CSSProperties =
    frogLeft !== null
      ? { left: `${frogLeft}px` }
      : { left: '0px', opacity: 0 };   // hidden until first measurement

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section className="refresher-card frog-jump-task" id="frog-jump-task">
      <h2 className="task-heading" id="task-4-heading">Task 4</h2>

      {/* ── Header ── */}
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

      {/* ── Problem bar ── */}
      {problem && (
        <div className="frog-problem-bar" id="frog-problem-bar" aria-label="Current problem">
          <div className="frog-problem-left">
            <div className="frog-equation" id="frog-equation" aria-live="polite">
              {problem.a}
              {' + '}
              {problem.b}
              {' = '}
              {equationComplete
                ? <span className="eq-answer">{problem.answer}</span>
                : <span className="eq-blank" aria-label="answer blank" />}
            </div>
            <p className="frog-instruction" id="frog-instruction" aria-hidden="true">
              {equationComplete
                ? `Frog landed on ${problem.answer}!`
                : problemInstruction(problem)}
            </p>
          </div>
          <div
            className="frog-jumps-info"
            aria-label={`${madeJumps} of ${totalJumps} jumps made`}
          >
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

      {/* ── Controls ── */}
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
        <div
          className="frog-round-progress"
          aria-label={`Round ${round} of ${ROUNDS_PER_GAME}`}
        >
          {Array.from({ length: ROUNDS_PER_GAME }, (_, i) => {
            const idx = i + 1;
            const cls = idx < round ? 'done' : idx === round ? 'current' : '';
            return (
              <span
                key={i}
                className={`frog-round-dot${cls ? ` ${cls}` : ''}`}
                aria-hidden="true"
              />
            );
          })}
        </div>
      </div>

      {/* ── Pond wrap (contains the win banner above the pond) ── */}
      <div className="frog-pond-wrap">

        {/* Round-won banner floats above the pond */}
        {roundWon && problem && (
          <div className="frog-round-won-banner" aria-hidden="true">
            <span className="frog-won-emoji">🎉</span>
            <span className="frog-won-eq">
              {problem.a} + {problem.b} = {problem.answer}
            </span>
          </div>
        )}

        {/* ── Pond ── */}
        <div
          className="frog-pond"
          id="frog-pond"
          ref={pondRef}
          role="region"
          aria-label="Frog pond number line"
        >
          {/* Water surface */}
          <div className="frog-water" aria-hidden="true" />

          {/* Lily pad row */}
          <div
            className="frog-pad-row"
            id="frog-pad-row"
            role="group"
            aria-label="Lily pads 0 to 10"
          >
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

          {/* Frog — outer anchor tracks exact pad centre; inner hopper animates vertically only */}
          <div
            className="frog-wrapper"
            id="frog-wrapper"
            aria-hidden="true"
            style={frogStyle}
          >
            <div
              className={`frog-hopper${isJumping ? ' jumping' : ''}${celebrating ? ' celebrating' : ''}`}
            >
              <FrogSvg size={48} />
            </div>
            <div className={`frog-shadow${isJumping || celebrating ? ' airborne' : ''}`} />
          </div>

          {/* +1 floats */}
          {floats.floats.map((f) => (
            <PlusOne key={f.id} onDone={() => floats.remove(f.id)} />
          ))}

          {/* Tutorial overlay */}
          {showTutorial && currentTutorialStep && (
            <div
              className="frog-tutorial-overlay"
              id="frog-tutorial-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="How to play tutorial"
            >
              <h3>How to play</h3>
              <p className="frog-tutorial-text">{currentTutorialStep.text}</p>

              {/* Mini animated demo */}
              <div className="frog-tutorial-demo" aria-hidden="true">
                <div className="frog-tutorial-demo-pads">
                  {[TUTORIAL_DEMO_A, TUTORIAL_DEMO_A + 1, TUTORIAL_DEMO_A + 2].map((n) => (
                    <div
                      key={n}
                      className={`frog-tutorial-mini-pad${
                        currentTutorialStep.highlightPad === n ? ' demo-active' : ''
                      }`}
                    >
                      {n}
                    </div>
                  ))}
                </div>
                <div className="frog-tutorial-frog" aria-hidden="true">
                  <FrogSvg size={28} />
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
