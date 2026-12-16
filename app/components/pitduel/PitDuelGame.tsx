'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import MapErrorBoundary from '../map/MapErrorBoundary';
import ThemeToggle from '../map/ThemeToggle';
import { usePalette } from '../map/theme';
import { usePrefersReducedMotion } from '../map/usePrefersReducedMotion';
import { LEVELS, LEVEL_IDS, type Level } from './bot';
import DuelHud from './DuelHud';
import DuelLoading from './DuelLoading';
import { EMPTY_RECORD, saveResult, useDuelRecord, type LevelRecord } from './record';
import { BLINK, HASTE, HATCHET, ROUNDS_TO_WIN, type FighterId } from './rules';
import { leaveMatch, onDuel, session, startMatch } from './session';

// three.js and the scene load only in the browser, after the page is interactive.
const DuelCanvas = dynamic(() => import('./DuelCanvas'), { ssr: false, loading: () => <DuelLoading /> });

interface Result {
    winner: FighterId;
    level: Level;
    score: string;
    throws: number;
    hits: number;
    taken: number;
}

const HITS_TO_WIN_ROUND = Math.round(100 / HATCHET.damage);

const card = 'rounded-3xl bg-gradient-to-br from-[#3d3168]/95 to-[#1b1535]/95 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur';
const pinkButton =
    'inline-flex items-center justify-center gap-2 rounded-full bg-pink-400 px-6 py-3 font-bold text-[#1b1535] shadow-[0_0_24px_rgb(255_95_162/0.5)] transition hover:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300';
const ghostButton =
    'inline-flex items-center justify-center rounded-full px-5 py-3 font-semibold text-white/85 ring-1 ring-white/25 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300';

function recordText(r: LevelRecord) {
    if (!r.wins && !r.losses) return 'Not played yet';
    return `${r.wins}W ${r.losses}L${r.bestStreak > 1 ? ` · best streak ${r.bestStreak}` : ''}`;
}

const CONTROLS: [string, string][] = [
    ['Move', 'Right-click, or tap'],
    ['Q · Hatchet', `Throw at the cursor. ${HATCHET.cooldown} s cooldown`],
    ['D · Blink', `Short teleport. ${BLINK.cooldown} s cooldown`],
    ['F · Haste', `Run faster for ${HASTE.seconds} s. ${HASTE.cooldown} s cooldown`],
];

function Menu({ level, onLevel, onStart }: { level: Level; onLevel: (level: Level) => void; onStart: () => void }) {
    const record = useDuelRecord();
    const reducedMotion = usePrefersReducedMotion();
    return (
        <div className="absolute inset-0 z-40 overflow-y-auto bg-slate-950/35 px-3 pb-24 pt-6 sm:py-10">
            <div className={`${card} mx-auto max-w-2xl p-6 sm:p-8`}>
                <p className="text-xs font-bold uppercase tracking-widest text-pink-300">Arcade · 1v1</p>
                <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Pit Duel</h1>
                <p className="mt-3 leading-relaxed text-white/85">
                    One pit, split down the middle by a line of lanterns. Neither of you can cross it or climb out. The only way to deal damage
                    is a thrown hatchet: land {HITS_TO_WIN_ROUND} to take the round, and the first to {ROUNDS_TO_WIN} rounds wins. A hit slows the
                    target, so make the next one count.
                </p>

                <dl className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    {CONTROLS.map(([term, detail]) => (
                        <div key={term} className="flex gap-2">
                            <dt className="shrink-0 font-bold text-pink-200">{term}</dt>
                            <dd className="text-white/75">{detail}</dd>
                        </div>
                    ))}
                </dl>

                <fieldset className="mt-6">
                    <legend className="text-sm font-bold text-white">Opponent</legend>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        {LEVEL_IDS.map((id) => {
                            const selected = id === level;
                            return (
                                <label
                                    key={id}
                                    className={`cursor-pointer rounded-2xl p-3.5 ring-2 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pink-300 ${
                                        selected ? 'bg-white/15 ring-pink-300' : 'bg-white/5 ring-white/10 hover:bg-white/10'
                                    }`}
                                >
                                    <input type="radio" name="level" value={id} checked={selected} onChange={() => onLevel(id)} className="sr-only" />
                                    <span className="block font-bold">{LEVELS[id].label}</span>
                                    <span className="mt-1 block text-xs leading-snug text-white/70">{LEVELS[id].blurb}</span>
                                    <span className="mt-2 block text-[11px] font-semibold text-pink-200/90">{recordText(record[id] ?? EMPTY_RECORD)}</span>
                                </label>
                            );
                        })}
                    </div>
                </fieldset>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={onStart} className={pinkButton}>
                        Start duel →
                    </button>
                    {reducedMotion && <p className="text-xs text-white/65">Reduced motion is on: the duel still plays, without camera shake or spinning.</p>}
                </div>
            </div>
        </div>
    );
}

function Results({ result, onRematch, onMenu }: { result: Result; onRematch: () => void; onMenu: () => void }) {
    const record = useDuelRecord()[result.level] ?? EMPTY_RECORD;
    const won = result.winner === 'you';
    const accuracy = result.throws ? Math.round((result.hits / result.throws) * 100) : 0;
    const stats: [string, string][] = [
        ['Hatchets landed', `${result.hits} of ${result.throws}`],
        ['Accuracy', `${accuracy}%`],
        ['Hits taken', String(result.taken)],
        [`Record vs ${LEVELS[result.level].label}`, `${record.wins}W ${record.losses}L`],
    ];
    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 px-3 py-6">
            <div role="dialog" aria-labelledby="duel-result" className={`${card} w-full max-w-md p-6 text-center sm:p-8`}>
                <p className="text-xs font-bold uppercase tracking-widest text-pink-300">{LEVELS[result.level].label} bot</p>
                <h2 id="duel-result" className={`mt-1 text-4xl font-black ${won ? 'text-amber-200' : 'text-white'}`}>
                    {won ? 'Victory' : 'Defeat'}
                </h2>
                <p className="mt-1 text-lg font-bold tabular-nums text-white/85">{result.score}</p>
                {won && record.streak > 1 && <p className="mt-1 text-sm font-semibold text-pink-200">{record.streak} wins in a row</p>}
                <dl className="mt-5 grid grid-cols-2 gap-2 text-left">
                    {stats.map(([term, value]) => (
                        <div key={term} className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/60">{term}</dt>
                            <dd className="text-lg font-bold tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button type="button" onClick={onRematch} className={pinkButton} autoFocus>
                        Rematch
                    </button>
                    <button type="button" onClick={onMenu} className={ghostButton}>
                        Change opponent
                    </button>
                </div>
            </div>
        </div>
    );
}

function Fallback() {
    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-white">
            <p className="text-2xl font-bold">Pit Duel</p>
            <p className="max-w-md text-white/80">The duel needs WebGL, which {`couldn't`} start in this browser.</p>
        </div>
    );
}

/** Pit Duel: a 1v1 hatchet duel against a bot, a cabinet in the town's arcade. */
export default function PitDuelGame() {
    const palette = usePalette();
    const [screen, setScreen] = useState<'menu' | 'match'>('menu');
    const [level, setLevel] = useState<Level>('medium');
    const [result, setResult] = useState<Result | null>(null);

    useEffect(
        () =>
            onDuel((event) => {
                if (event.type !== 'matchOver') return;
                const { you, bot } = session.duel.fighters;
                const { wins } = session.duel;
                saveResult(session.level, event.winner === 'you');
                setResult({
                    winner: event.winner,
                    level: session.level,
                    score: `${wins.you} - ${wins.bot}`,
                    throws: you.throws,
                    hits: you.hits,
                    taken: bot.hits,
                });
            }),
        [],
    );

    // Leaving the page ends the match, so the pit is fresh next time.
    useEffect(() => leaveMatch, []);

    const start = () => {
        setResult(null);
        startMatch(level);
        setScreen('match');
    };
    const toMenu = () => {
        setResult(null);
        leaveMatch();
        setScreen('menu');
    };

    return (
        <section
            aria-label="Pit Duel, a 1v1 hatchet duel"
            className="relative h-svh w-full overflow-hidden transition-[background] duration-500"
            style={{ background: palette.backdrop }}
        >
            <MapErrorBoundary fallback={<Fallback />}>
                <DuelCanvas />
            </MapErrorBoundary>

            {screen === 'match' && <DuelHud onLeave={toMenu} />}
            {screen === 'menu' && <Menu level={level} onLevel={setLevel} onStart={start} />}
            {result && <Results result={result} onRematch={start} onMenu={toMenu} />}

            {screen === 'menu' && (
                <div className="absolute bottom-4 right-4 z-[60] flex gap-2">
                    <ThemeToggle />
                    <Link
                        href="/"
                        className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-blue-500 shadow-md ring-1 ring-blue-500/20 backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                    >
                        ← Back to town
                    </Link>
                </div>
            )}
        </section>
    );
}
