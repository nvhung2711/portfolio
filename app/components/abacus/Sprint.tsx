'use client';

import { useEffect, useReducer, useRef } from 'react';
import Abacus from './Abacus';
import { saveBest, useBests } from './bests';
import { primaryButton, secondaryButton } from './Lesson';
import { abacusValue, emptyAbacus, type Abacus as AbacusState } from './soroban';
import { LEVELS, SPRINT_SECONDS, bestKey, makeProblem, type LevelId, type Problem, type SprintMode } from './problems';

type Feedback = { correct: boolean; answer: number };

type State = {
    phase: 'setup' | 'running' | 'done';
    level: LevelId;
    mode: SprintMode;
    problem: Problem;
    abacus: AbacusState;
    typed: string;
    score: number;
    attempts: number;
    endsAt: number;
    now: number;
    feedback: Feedback | null;
    previousBest: number | null;
};

type Action =
    | { type: 'choose'; level?: LevelId; mode?: SprintMode }
    | { type: 'start'; now: number; problem: Problem; previousBest: number | null }
    | { type: 'tick'; now: number }
    | { type: 'abacus'; abacus: AbacusState }
    | { type: 'typed'; typed: string }
    | { type: 'submit'; next: Problem }
    | { type: 'setup' };

function reducer(state: State, action: Action): State {
    switch (action.type) {
        case 'choose':
            return { ...state, level: action.level ?? state.level, mode: action.mode ?? state.mode };
        case 'start':
            return {
                ...state,
                phase: 'running',
                problem: action.problem,
                abacus: emptyAbacus(),
                typed: '',
                score: 0,
                attempts: 0,
                endsAt: action.now + SPRINT_SECONDS * 1000,
                now: action.now,
                feedback: null,
                previousBest: action.previousBest,
            };
        case 'tick':
            if (state.phase !== 'running') return state;
            return action.now >= state.endsAt ? { ...state, phase: 'done', now: state.endsAt } : { ...state, now: action.now };
        case 'abacus':
            return { ...state, abacus: action.abacus };
        case 'typed':
            return { ...state, typed: action.typed.replace(/[^0-9]/g, '').slice(0, 7) };
        case 'submit': {
            if (state.phase !== 'running') return state;
            if (state.mode === 'mental' && state.typed === '') return state;
            const given = state.mode === 'abacus' ? abacusValue(state.abacus) : Number(state.typed);
            const correct = given === state.problem.answer;
            return {
                ...state,
                problem: action.next,
                abacus: emptyAbacus(),
                typed: '',
                score: state.score + (correct ? 1 : 0),
                attempts: state.attempts + 1,
                feedback: { correct, answer: state.problem.answer },
            };
        }
        case 'setup':
            return { ...state, phase: 'setup' };
    }
}

const INITIAL: State = {
    phase: 'setup',
    level: 'beginner',
    mode: 'abacus',
    problem: { rows: [], answer: 0 },
    abacus: emptyAbacus(),
    typed: '',
    score: 0,
    attempts: 0,
    endsAt: 0,
    now: 0,
    feedback: null,
    previousBest: null,
};

function levelById(id: LevelId) {
    return LEVELS.find((level) => level.id === id) ?? LEVELS[0];
}

export default function Sprint() {
    const [state, dispatch] = useReducer(reducer, INITIAL);
    const bests = useBests();
    const level = levelById(state.level);
    const key = bestKey(state.level, state.mode);

    function start() {
        dispatch({ type: 'start', now: Date.now(), problem: makeProblem(level), previousBest: bests[key] ?? null });
    }

    function submit() {
        dispatch({ type: 'submit', next: makeProblem(level) });
    }

    const running = state.phase === 'running';
    useEffect(() => {
        if (!running) return;
        const timer = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 200);
        return () => window.clearInterval(timer);
    }, [running]);

    // Keep the best score once a round ends. Writing storage is the only side effect here.
    const { phase, score } = state;
    useEffect(() => {
        if (phase === 'done') saveBest(key, score);
    }, [phase, key, score]);

    if (state.phase === 'setup') {
        return <Setup state={state} dispatch={dispatch} bests={bests} onStart={start} />;
    }
    if (state.phase === 'done') {
        return <Results state={state} onAgain={start} onSetup={() => dispatch({ type: 'setup' })} />;
    }
    return <Round state={state} dispatch={dispatch} onSubmit={submit} />;
}

type Dispatch = (action: Action) => void;

function Setup({ state, dispatch, bests, onStart }: { state: State; dispatch: Dispatch; bests: Record<string, number>; onStart: () => void }) {
    return (
        <div className="max-w-3xl">
            <h2 className="font-poppins text-2xl font-bold sm:text-3xl">Race the clock</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-white/80">
                You get {SPRINT_SECONDS} seconds. Each sum is a column of numbers, like a competition paper: work it out, give your answer, and the next one comes straight away.
            </p>

            <fieldset className="mt-8">
                <legend className="text-xs font-bold uppercase tracking-widest text-pink-300">Level</legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {LEVELS.map((candidate) => {
                        const best = bests[bestKey(candidate.id, state.mode)];
                        const selected = candidate.id === state.level;
                        return (
                            <label
                                key={candidate.id}
                                className={`cursor-pointer rounded-2xl p-4 ring-1 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sky-300 ${
                                    selected ? 'bg-pink-400/15 ring-pink-300' : 'bg-white/5 ring-white/15 hover:bg-white/10'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="level"
                                    value={candidate.id}
                                    checked={selected}
                                    onChange={() => dispatch({ type: 'choose', level: candidate.id })}
                                    className="sr-only"
                                />
                                <span className="block font-poppins font-bold">{candidate.label}</span>
                                <span className="mt-1 block text-sm text-white/70">{candidate.detail}</span>
                                <span className="mt-3 block text-xs font-semibold text-white/50">{best === undefined ? 'No best yet' : `Best: ${best}`}</span>
                            </label>
                        );
                    })}
                </div>
            </fieldset>

            <fieldset className="mt-8">
                <legend className="text-xs font-bold uppercase tracking-widest text-pink-300">How you count</legend>
                <div className="mt-3 inline-flex rounded-full bg-white/5 p-1 ring-1 ring-white/15">
                    {(
                        [
                            ['abacus', 'With the abacus'],
                            ['mental', 'In your head'],
                        ] as const
                    ).map(([mode, label]) => (
                        <label
                            key={mode}
                            className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-300 ${
                                state.mode === mode ? 'bg-white text-[#1b1535]' : 'text-white/75 hover:text-white'
                            }`}
                        >
                            <input
                                type="radio"
                                name="mode"
                                value={mode}
                                checked={state.mode === mode}
                                onChange={() => dispatch({ type: 'choose', mode })}
                                className="sr-only"
                            />
                            {label}
                        </label>
                    ))}
                </div>
                <p className="mt-3 text-sm text-white/60">
                    {state.mode === 'abacus'
                        ? 'Set your answer on the beads and press Enter or Check.'
                        : 'No beads. At the higher competition levels we could not bring an abacus, so we pictured one in our heads. Type your answer.'}
                </p>
            </fieldset>

            <button type="button" onClick={onStart} className={`${primaryButton} mt-8`}>
                Start the clock
            </button>
        </div>
    );
}

function Round({ state, dispatch, onSubmit }: { state: State; dispatch: Dispatch; onSubmit: () => void }) {
    const secondsLeft = Math.max(0, Math.ceil((state.endsAt - state.now) / 1000));
    const input = useRef<HTMLInputElement>(null);
    const round = useRef<HTMLDivElement>(null);

    // On a phone the round starts below the intro, so bring the sum and the abacus into view.
    useEffect(() => {
        round.current?.scrollIntoView({ block: 'nearest' });
    }, []);
    const { mode, problem } = state;

    // Mental mode keeps the cursor in the answer box from one sum to the next.
    useEffect(() => {
        if (mode === 'mental') input.current?.focus();
    }, [mode, problem]);

    return (
        <div ref={round} className="scroll-mt-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="font-poppins text-lg font-bold">
                    Score <span className="tabular-nums text-pink-300">{state.score}</span>
                </p>
                <p className={`font-poppins text-3xl font-black tabular-nums ${secondsLeft <= 10 ? 'text-pink-300' : ''}`} aria-label={`${secondsLeft} seconds left`}>
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-pink-400" style={{ width: `${(secondsLeft / SPRINT_SECONDS) * 100}%` }} />
            </div>

            <div className={`mt-6 grid items-start gap-2 sm:gap-6 ${mode === 'abacus' ? 'md:grid-cols-[auto_minmax(0,36rem)] md:justify-center md:gap-12' : ''}`}>
                <div className="mx-auto w-fit min-w-36">
                    <ol className="rounded-2xl bg-white/5 px-6 py-5 text-right font-poppins text-3xl font-bold tabular-nums ring-1 ring-white/15" aria-label="Sum">
                        {problem.rows.map((row, index) => (
                            <li key={index} className="leading-snug">
                                {row < 0 ? `−${-row}` : row}
                            </li>
                        ))}
                    </ol>
                    <p className="mt-3 h-6 text-center text-sm font-semibold" aria-live="polite">
                        {state.feedback && (state.feedback.correct ? <span className="text-emerald-300">✓ Correct</span> : <span className="text-pink-300">✗ It was {state.feedback.answer.toLocaleString('en-AU')}</span>)}
                    </p>
                </div>

                <form
                    className="w-full min-w-0"
                    onSubmit={(event) => {
                        event.preventDefault();
                        onSubmit();
                    }}
                >
                    {mode === 'abacus' ? (
                        <>
                            <Abacus value={state.abacus} onChange={(abacus) => dispatch({ type: 'abacus', abacus })} label="Answer abacus" onEnter={onSubmit} />
                            <div className="mt-4 flex justify-center gap-3">
                                <button type="submit" className={primaryButton}>
                                    Check
                                </button>
                                <button type="button" onClick={() => dispatch({ type: 'abacus', abacus: emptyAbacus() })} className={secondaryButton}>
                                    Clear beads
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="mx-auto flex max-w-sm gap-3">
                            <label className="sr-only" htmlFor="sprint-answer">
                                Your answer
                            </label>
                            <input
                                id="sprint-answer"
                                ref={input}
                                inputMode="numeric"
                                autoComplete="off"
                                value={state.typed}
                                onChange={(event) => dispatch({ type: 'typed', typed: event.target.value })}
                                placeholder="Answer"
                                className="min-w-0 flex-1 rounded-full bg-white px-5 py-2.5 font-poppins text-xl font-bold tabular-nums text-[#1b1535] outline-none ring-pink-300 placeholder:font-medium placeholder:text-slate-400 focus:ring-4"
                            />
                            <button type="submit" className={primaryButton}>
                                Check
                            </button>
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}

function Results({ state, onAgain, onSetup }: { state: State; onAgain: () => void; onSetup: () => void }) {
    const level = levelById(state.level);
    const accuracy = state.attempts === 0 ? 0 : Math.round((state.score / state.attempts) * 100);
    const newBest = state.score > 0 && (state.previousBest === null || state.score > state.previousBest);
    const best = Math.max(state.score, state.previousBest ?? 0);

    return (
        <div className="max-w-xl" aria-live="polite">
            <p className="text-xs font-bold uppercase tracking-widest text-pink-300">
                Time! {level.label} · {state.mode === 'abacus' ? 'with the abacus' : 'in your head'}
            </p>
            <p className="mt-2 font-poppins text-6xl font-black tabular-nums">{state.score}</p>
            <p className="mt-1 text-white/80">
                {state.score} of {state.attempts} right{state.attempts > 0 && ` · ${accuracy}% accuracy`}
            </p>
            {newBest ? (
                <p className="mt-4 inline-flex rounded-full bg-pink-400/20 px-4 py-1.5 text-sm font-bold text-pink-200 ring-1 ring-pink-300/60">New best score!</p>
            ) : (
                <p className="mt-4 text-sm text-white/60">Your best here is {best}.</p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
                <button type="button" onClick={onAgain} className={primaryButton}>
                    Play again
                </button>
                <button type="button" onClick={onSetup} className={secondaryButton}>
                    Change level
                </button>
            </div>
        </div>
    );
}
