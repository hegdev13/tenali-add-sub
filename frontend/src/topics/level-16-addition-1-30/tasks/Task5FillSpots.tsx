import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { RotateCcw, ThumbsUp, ArrowDown } from 'lucide-react';
import { WinOverlay } from '../../../components/WinOverlay';
import { HintHand } from '../../../components/HintHand';
import { PlusOne } from '../../../components/PlusOne';
import { useIdleHint } from '../../../hooks/useIdleHint';
import { useFloats } from '../../../hooks/useFloats';
import { useDelayedFlag } from '../../../hooks/useDelayedFlag';
import {
  canvasPercent,
  indexOfElementAt,
  pathBetween,
  startPointerDrag,
  type HintPath,
} from '../../../lib/canvas';
import {
  ROUNDS_PER_GAME,
  canPlaceInAnswer,
  canPlaceInGroup2,
  countAnswerPlaced,
  isFillSpotsSolved,
  makeFillSpotsProblems,
  makeSpotBlocks,
  nextHintTarget,
  type BlockColor,
  type FillSpotsProblem,
  type LooseSpotBlock,
  type SlotTarget,
} from '../logic/fillSpots';
import type { TaskProps } from '../../../topics/types';
import '../level16.css';
import './task5-fill-spots.css';

const LOOSE_BLOCK_SIZE = 44;
const SLOT_HIT_PAD = 8;
const CHEER_DELAY_MS = 450;
const CHEER_MS = 1300;
const AFTER_ROUND_MS = CHEER_DELAY_MS + CHEER_MS + 300;

interface DragState {
  id: number;
  startX: number;
  startY: number;
}

type HintInfo = HintPath & { color: BlockColor; key: string };

const COLOR_HEX: Record<BlockColor, string> = {
  red: '#e53935',
  yellow: '#f6b91c',
};

const emptyGroup2 = (p: FillSpotsProblem): (BlockColor | null)[] =>
  Array.from({ length: p.b }, () => null);

const emptyAnswer = (p: FillSpotsProblem): (BlockColor | null)[] =>
  Array.from({ length: p.answer }, () => null);

export const Task5FillSpots = ({ onNext }: TaskProps) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const group2Refs = useRef<(HTMLButtonElement | null)[]>([]);
  const answerRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [problems, setProblems] = useState<FillSpotsProblem[]>(() => makeFillSpotsProblems());
  const [round, setRound] = useState(1);
  const problem = problems[round - 1];

  const [group2Slots, setGroup2Slots] = useState<(BlockColor | null)[]>(() => emptyGroup2(problems[0]));
  const [answerSlots, setAnswerSlots] = useState<(BlockColor | null)[]>(() => emptyAnswer(problems[0]));
  const [blocks, setBlocks] = useState<LooseSpotBlock[]>(() =>
    makeSpotBlocks(problems[0], LOOSE_BLOCK_SIZE),
  );
  const [drag, setDrag] = useState<DragState | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SlotTarget | null>(null);
  const [cheer, setCheer] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const floats = useFloats();
  const rejectTimer = useRef<number | undefined>(undefined);

  const roundSolved = problem ? isFillSpotsSolved(group2Slots, answerSlots, problem) : false;
  const answerCount = countAnswerPlaced(answerSlots);
  const showWin = useDelayedFlag(gameComplete, 400);

  // Idle hint: find next needed colour + slot, then animate hand from a matching loose block
  const { hint, poke } = useIdleHint<HintInfo>(() => {
    const canvas = canvasRef.current;
    if (!canvas || !problem || roundSolved || gameComplete) return null;
    const needed = nextHintTarget(group2Slots, answerSlots, problem);
    if (!needed) return null;

    const matchingBlock = blocks.find((b) => b.color === needed.color);
    if (!matchingBlock) return null;

    const blockEl = canvas.querySelector<HTMLElement>(`[data-spot-block-id="${matchingBlock.id}"]`);
    const slotEl =
      needed.target.zone === 'group2'
        ? group2Refs.current[needed.target.index]
        : answerRefs.current[needed.target.index];
    if (!blockEl || !slotEl) return null;

    return {
      ...pathBetween(canvas, blockEl, slotEl),
      color: needed.color,
      key: `${round}-${needed.target.zone}-${needed.target.index}-${matchingBlock.id}`,
    };
  });

  // Cheer on solved round, then advance or finish
  useEffect(() => {
    if (!roundSolved || gameComplete) return;
    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        setCheer(true);
        setAnnouncement(`Great job! ${problem.a} + ${problem.b} = ${problem.answer}!`);
      }, CHEER_DELAY_MS),
    );
    timers.push(window.setTimeout(() => setCheer(false), CHEER_DELAY_MS + CHEER_MS));
    timers.push(
      window.setTimeout(() => {
        if (round >= ROUNDS_PER_GAME) {
          setGameComplete(true);
          setAnnouncement('Awesome! You completed all the rounds!');
        } else {
          const nextRound = round + 1;
          const nextProblem = problems[nextRound - 1];
          setRound(nextRound);
          setGroup2Slots(emptyGroup2(nextProblem));
          setAnswerSlots(emptyAnswer(nextProblem));
          setBlocks(makeSpotBlocks(nextProblem, LOOSE_BLOCK_SIZE));
          setDrag(null);
          setSelectedBlockId(null);
          floats.clear();
          setAnnouncement(`Round ${nextRound}. Fill the spots to make ${nextProblem.answer}!`);
          poke();
        }
      }, AFTER_ROUND_MS),
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setCheer(false);
    };
  }, [roundSolved, gameComplete, round, problems]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => window.clearTimeout(rejectTimer.current), []);

  const reset = useCallback(() => {
    window.clearTimeout(rejectTimer.current);
    const fresh = makeFillSpotsProblems();
    setProblems(fresh);
    setRound(1);
    setGroup2Slots(emptyGroup2(fresh[0]));
    setAnswerSlots(emptyAnswer(fresh[0]));
    setBlocks(makeSpotBlocks(fresh[0], LOOSE_BLOCK_SIZE));
    setDrag(null);
    setSelectedBlockId(null);
    setRejectTarget(null);
    setCheer(false);
    setGameComplete(false);
    floats.clear();
    setAnnouncement(`Game reset. Fill the spots to make ${fresh[0].answer}!`);
    poke();
  }, [floats, poke]);

  const flashReject = useCallback((target: SlotTarget, msg: string) => {
    setRejectTarget(target);
    setAnnouncement(msg);
    window.clearTimeout(rejectTimer.current);
    rejectTimer.current = window.setTimeout(() => setRejectTarget(null), 480);
  }, []);

  const tryPlaceBlock = useCallback(
    (block: LooseSpotBlock, target: SlotTarget): boolean => {
      if (!problem || roundSolved || gameComplete) return false;

      if (target.zone === 'group2') {
        if (canPlaceInGroup2(group2Slots, target.index, block.color)) {
          setGroup2Slots((prev) => prev.map((v, i) => (i === target.index ? block.color : v)));
          setBlocks((bs) => bs.filter((b) => b.id !== block.id));
          setSelectedBlockId(null);
          setAnnouncement(`Placed yellow block in group ${problem.b}.`);
          return true;
        }
        flashReject(
          target,
          block.color === 'red'
            ? `Group ${problem.b} needs yellow blocks!`
            : 'That spot is already filled!',
        );
        return false;
      }

      if (canPlaceInAnswer(answerSlots, target.index, block.color, problem)) {
        setAnswerSlots((prev) => prev.map((v, i) => (i === target.index ? block.color : v)));
        setBlocks((bs) => bs.filter((b) => b.id !== block.id));
        setSelectedBlockId(null);
        floats.add();
        setAnnouncement(`Placed ${block.color} block in the answer row.`);
        return true;
      }

      flashReject(
        target,
        answerSlots[target.index] !== null
          ? 'That spot is already filled!'
          : `We already have enough ${block.color} blocks in the answer!`,
      );
      return false;
    },
    [problem, roundSolved, gameComplete, group2Slots, answerSlots, floats, flashReject],
  );

  // Pointer drag handlers (reused from Activity 3 pattern)
  const handleDown = (e: ReactPointerEvent<HTMLButtonElement>, block: LooseSpotBlock) => {
    if (roundSolved || gameComplete) return;
    startPointerDrag(e);
    setDrag({ id: block.id, startX: block.x, startY: block.y });
    poke();
  };

  const handleMove = (e: ReactPointerEvent<HTMLButtonElement>, id: number) => {
    if (drag?.id !== id) return;
    const pos = canvasPercent(canvasRef.current, e.clientX, e.clientY, 4);
    if (!pos) return;
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...pos } : b)));
    poke();
  };

  const handleUp = (e: ReactPointerEvent<HTMLButtonElement>, block: LooseSpotBlock) => {
    if (drag?.id !== block.id) return;
    const { startX, startY } = drag;
    setDrag(null);
    poke();

    const g2Index = indexOfElementAt(group2Refs.current, e.clientX, e.clientY, SLOT_HIT_PAD);
    if (g2Index >= 0) {
      if (!tryPlaceBlock(block, { zone: 'group2', index: g2Index })) {
        setBlocks((bs) => bs.map((b) => (b.id === block.id ? { ...b, x: startX, y: startY } : b)));
      }
      return;
    }

    const ansIndex = indexOfElementAt(answerRefs.current, e.clientX, e.clientY, SLOT_HIT_PAD);
    if (ansIndex >= 0) {
      if (!tryPlaceBlock(block, { zone: 'answer', index: ansIndex })) {
        setBlocks((bs) => bs.map((b) => (b.id === block.id ? { ...b, x: startX, y: startY } : b)));
      }
      return;
    }

    // If tapped without dragging far, toggle keyboard/tap selection
    if (Math.hypot(block.x - startX, block.y - startY) < 1.5) {
      setSelectedBlockId((prev) => (prev === block.id ? null : block.id));
    }
  };

  const handleSlotActivate = (target: SlotTarget) => {
    if (roundSolved || gameComplete || selectedBlockId === null) return;
    const block = blocks.find((b) => b.id === selectedBlockId);
    if (!block) return;
    poke();
    tryPlaceBlock(block, target);
  };

  if (!problem) return null;

  return (
    <section className="refresher-card fill-spots-task" id="fill-spots-task">
      <h2 className="task-heading" id="task-5-heading">
        Task 5
      </h2>

      {/* Controls & round progress */}
      <div className="fill-spots-controls">
        <button id="fill-spots-reset-btn" className="btn btn-secondary btn-sm" onClick={reset}>
          <RotateCcw size={14} /> Reset
        </button>
        <div
          className="fill-spots-progress"
          aria-label={`Round ${round} of ${ROUNDS_PER_GAME}`}
        >
          {Array.from({ length: ROUNDS_PER_GAME }, (_, i) => {
            const idx = i + 1;
            const cls = idx < round ? 'done' : idx === round ? 'current' : '';
            return (
              <span
                key={i}
                className={`fill-round-dot${cls ? ` ${cls}` : ''}`}
                aria-hidden="true"
              />
            );
          })}
        </div>
      </div>

      {/* Top question panel */}
      <div className="fill-question-panel" id="fill-question-panel">
        <div className="fill-question-center">
          <h3 className="fill-question-title" id="fill-question-title">
            Fill the spots to make {problem.answer}!
          </h3>
          <div className="fill-question-eq" aria-label={`${problem.a} plus ${problem.b} equals ${problem.answer}`}>
            <span className="fill-eq-num">{problem.a}</span>
            <span className="fill-eq-blocks" aria-hidden="true">
              {Array.from({ length: problem.a }, (_, i) => (
                <span key={i} className="fill-mini-block red" />
              ))}
            </span>
            <span className="fill-eq-plus">+</span>
            <span className="fill-eq-num">{problem.b}</span>
            <span className="fill-eq-blocks" aria-hidden="true">
              {Array.from({ length: problem.b }, (_, i) => (
                <span key={i} className="fill-mini-block yellow" />
              ))}
            </span>
          </div>
        </div>
        <div className="fill-total-badge" id="fill-total-badge">
          = {problem.answer}
        </div>
      </div>

      {/* Checkerboard playground */}
      <div className="canvas-wrap">
        <div
          className={`fill-playground${cheer ? ' dimmed' : ''}`}
          ref={canvasRef}
          id="fill-spots-canvas"
          onPointerDown={poke}
        >
          <div className="fill-board-zones">
            {/* Group 1 (pre-filled red) + Group 2 (empty for yellow) */}
            <div className="fill-groups-row">
              <div className="fill-group-box" id="fill-group-1">
                <span className="fill-group-label">{problem.a}</span>
                <div className="fill-slots-row">
                  {Array.from({ length: problem.a }, (_, i) => (
                    <div
                      key={i}
                      className="fill-slot-btn prefilled"
                      aria-label={`Group 1 slot ${i + 1}, red block`}
                    >
                      <div className="fill-block-piece red" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="fill-plus-sign" aria-hidden="true">
                +
              </div>

              <div className="fill-group-box" id="fill-group-2">
                <span className="fill-group-label">{problem.b}</span>
                <div className="fill-slots-row">
                  {group2Slots.map((color, i) => {
                    const isReject =
                      rejectTarget?.zone === 'group2' && rejectTarget.index === i;
                    return (
                      <button
                        key={i}
                        id={`fill-group2-slot-${i}`}
                        ref={(el) => {
                          group2Refs.current[i] = el;
                        }}
                        type="button"
                        className={`fill-slot-btn${isReject ? ' reject' : ''}${
                          color === null && selectedBlockId !== null ? ' selectable' : ''
                        }`}
                        aria-label={`Group 2 slot ${i + 1}${color ? `, filled with ${color} block` : ', empty'}`}
                        onClick={() => handleSlotActivate({ zone: 'group2', index: i })}
                      >
                        {color && <div className={`fill-block-piece ${color} pop-in`} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="fill-combine-arrow" aria-hidden="true">
              <ArrowDown size={28} strokeWidth={3} />
            </div>

            {/* Answer row + live counter */}
            <div className="fill-answer-row">
              <div className="fill-answer-box" id="fill-answer-box" role="group" aria-label={`Answer row, ${problem.answer} spots`}>
                <div className="fill-slots-row">
                  {answerSlots.map((color, i) => {
                    const isReject =
                      rejectTarget?.zone === 'answer' && rejectTarget.index === i;
                    return (
                      <button
                        key={i}
                        id={`fill-answer-slot-${i}`}
                        ref={(el) => {
                          answerRefs.current[i] = el;
                        }}
                        type="button"
                        className={`fill-slot-btn${isReject ? ' reject' : ''}${
                          color === null && selectedBlockId !== null ? ' selectable' : ''
                        }`}
                        aria-label={`Answer slot ${i + 1}${color ? `, filled with ${color} block` : ', empty'}`}
                        onClick={() => handleSlotActivate({ zone: 'answer', index: i })}
                      >
                        {color && <div className={`fill-block-piece ${color} pop-in`} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className="fill-answer-counter"
                id="fill-answer-counter"
                aria-live="polite"
                aria-label={`Answer total: ${answerCount}`}
              >
                = {answerCount}
                {floats.floats.map((f) => (
                  <PlusOne key={f.id} onDone={() => floats.remove(f.id)} />
                ))}
              </div>
            </div>
          </div>

          {/* Loose draggable red & yellow blocks */}
          {blocks.map((b) => (
            <button
              key={b.id}
              id={`fill-loose-block-${b.id}`}
              data-spot-block-id={b.id}
              type="button"
              className={`fill-loose-block ${b.color}${drag?.id === b.id ? ' dragging' : ''}${
                selectedBlockId === b.id ? ' selected' : ''
              }`}
              aria-label={`${b.color} block${selectedBlockId === b.id ? ', selected' : ''}`}
              aria-pressed={selectedBlockId === b.id}
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: LOOSE_BLOCK_SIZE,
                height: LOOSE_BLOCK_SIZE,
                transform: `translate(-50%, -50%) rotate(${b.rot}deg) scale(${
                  drag?.id === b.id ? 1.12 : 1
                })`,
              }}
              onPointerDown={(e) => handleDown(e, b)}
              onPointerMove={(e) => handleMove(e, b.id)}
              onPointerUp={(e) => handleUp(e, b)}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedBlockId((prev) => (prev === b.id ? null : b.id));
                  poke();
                }
              }}
            />
          ))}

          {/* Idle HintHand */}
          {hint && !drag && !roundSolved && !gameComplete && (
            <HintHand
              key={hint.key}
              sx={hint.sx}
              sy={hint.sy}
              ex={hint.ex}
              ey={hint.ey}
              size={LOOSE_BLOCK_SIZE}
              color={COLOR_HEX[hint.color]}
            />
          )}

          {/* Final WinOverlay */}
          {showWin && (
            <WinOverlay
              idPrefix="fill-spots"
              title="You filled all the spots!"
              onTryAgain={reset}
              onNext={onNext}
            />
          )}
        </div>

        {cheer && (
          <div className="thumbs-up" id="fill-spots-thumbs-up" aria-hidden="true">
            <ThumbsUp size={160} strokeWidth={1.6} />
          </div>
        )}
      </div>

      <div aria-live="polite" aria-atomic="true" className="fill-sr-only" id="fill-spots-live">
        {announcement}
      </div>
    </section>
  );
};
