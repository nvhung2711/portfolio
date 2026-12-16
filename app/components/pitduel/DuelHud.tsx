'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../map/usePrefersReducedMotion';
import { LEVELS } from './bot';
import { BLINK, HASTE, HATCHET, MAX_HP, ROUNDS_TO_WIN, type Action, type Fighter, type FighterId } from './rules';
import { castSkill, onDuel, session } from './session';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

interface SkillInfo {
    action: Action;
    key: string;
    name: string;
    blurb: string;
    cooldown: number;
    readyAt: (f: Fighter) => number;
    icon: ReactNode;
}

const SKILLS: SkillInfo[] = [
    {
        action: 'throw',
        key: 'Q',
        name: 'Hatchet',
        blurb: 'Throw at the cursor. A hit slows.',
        cooldown: HATCHET.cooldown,
        readyAt: (f) => f.throwReadyAt,
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <path d="M4 20 15 9" />
                <path d="M13 4.5c2.5-1.2 5.3-.6 6.9 1.6l-5.8 5.8-3.6-3.6z" />
            </svg>
        ),
    },
    {
        action: 'blink',
        key: 'D',
        name: 'Blink',
        blurb: 'Short teleport towards the cursor',
        cooldown: BLINK.cooldown,
        readyAt: (f) => f.blinkReadyAt,
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <circle cx="6" cy="17" r="2.2" strokeDasharray="2 2" />
                <circle cx="17.5" cy="6.5" r="2.6" />
                <path d="m8.5 14.5 6-5.5M11 9h4.5v4.5" />
            </svg>
        ),
    },
    {
        action: 'haste',
        key: 'F',
        name: 'Haste',
        blurb: `Run ${Math.round((HASTE.factor - 1) * 100)}% faster for ${HASTE.seconds} seconds`,
        cooldown: HASTE.cooldown,
        readyAt: (f) => f.hasteReadyAt,
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <path d="M3 8h6M2 12h5M3 16h6" />
                <path d="M13 5.5 20 12l-7 6.5M11 9l3 3-3 3" />
            </svg>
        ),
    },
];

/** Every animation frame, from the live duel, without React renders. */
function useLiveFrame(tick: () => void) {
    const latest = useRef(tick);
    useEffect(() => {
        latest.current = tick;
    });
    useEffect(() => {
        let frame = 0;
        const loop = () => {
            latest.current();
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, []);
}

function HealthBar({ id }: { id: FighterId }) {
    const fill = useRef<HTMLDivElement>(null);
    const text = useRef<HTMLSpanElement>(null);
    const shown = useRef(-1);
    useLiveFrame(() => {
        const hp = session.duel.fighters[id].hp;
        if (hp === shown.current) return;
        shown.current = hp;
        if (fill.current) fill.current.style.transform = `scaleX(${hp / MAX_HP})`;
        if (text.current) text.current.textContent = `${hp} / ${MAX_HP}`;
    });
    const colors = id === 'you' ? 'from-[#5eea8a] to-[#1fa855]' : 'from-[#ff8a7a] to-[#d63c3c]';
    return (
        <div className="relative h-3.5 w-full overflow-hidden rounded-sm bg-slate-950/80 ring-1 ring-black/40">
            <div ref={fill} className={`h-full origin-left bg-gradient-to-b ${colors} transition-transform duration-150 motion-reduce:transition-none`} />
            {/* Five hits take a full bar: tick marks between them. */}
            <div aria-hidden className="absolute inset-0 grid grid-cols-5 divide-x divide-slate-950/60">
                {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} />
                ))}
            </div>
            <span ref={text} className="absolute inset-0 flex items-center justify-center text-[9px] font-bold leading-none text-white [text-shadow:0_1px_1px_rgb(0_0_0/0.8)]">
                {MAX_HP} / {MAX_HP}
            </span>
        </div>
    );
}

function RoundPips({ won, side }: { won: number; side: FighterId }) {
    return (
        <span className="flex gap-1" aria-label={`${won} of ${ROUNDS_TO_WIN} rounds`}>
            {Array.from({ length: ROUNDS_TO_WIN }, (_, i) => (
                <span
                    key={i}
                    className={`h-2.5 w-2.5 rotate-45 rounded-[2px] ring-1 ring-white/40 ${i < won ? (side === 'you' ? 'bg-blue-400' : 'bg-red-400') : 'bg-slate-900/60'}`}
                />
            ))}
        </span>
    );
}

function Scoreboard({ round, wins }: { round: number; wins: Record<FighterId, number> }) {
    return (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3 sm:top-4">
            <div className="grid w-full max-w-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-slate-900/85 px-3 py-2 text-white shadow-xl ring-1 ring-white/10 sm:gap-4 sm:px-4">
                <div className="grid gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-blue-200">You</span>
                        <RoundPips won={wins.you} side="you" />
                    </div>
                    <HealthBar id="you" />
                </div>
                <p className="text-center text-[10px] font-bold uppercase leading-tight tracking-widest text-white/70">
                    Round
                    <span className="block text-lg leading-none tabular-nums text-white">{round}</span>
                </p>
                <div className="grid gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <RoundPips won={wins.bot} side="bot" />
                        <span className="truncate text-red-200">Bot · {LEVELS[session.level].label}</span>
                    </div>
                    <HealthBar id="bot" />
                </div>
            </div>
        </div>
    );
}

/** "3, 2, 1, Fight!" and who took the round, in the middle of the pit. */
function Banner({ message }: { message: string | null }) {
    const countdown = useRef<HTMLSpanElement>(null);
    const shown = useRef('');
    useLiveFrame(() => {
        const duel = session.duel;
        const value = duel.phase === 'countdown' ? String(Math.max(1, Math.ceil(duel.phaseEndsAt - duel.time))) : '';
        if (value === shown.current || !countdown.current) return;
        shown.current = value;
        countdown.current.textContent = value;
    });
    return (
        <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[38%] flex flex-col items-center gap-2 text-center text-white">
            <span ref={countdown} className="text-6xl font-black tabular-nums [text-shadow:0_4px_18px_rgb(0_0_0/0.45)] empty:hidden" />
            {message && <span className="rounded-full bg-slate-900/80 px-5 py-2 text-xl font-extrabold shadow-xl ring-1 ring-white/10">{message}</span>}
        </div>
    );
}

function SkillButton({ skill, armed }: { skill: SkillInfo; armed: boolean }) {
    const cover = useRef<HTMLSpanElement>(null);
    const count = useRef<HTMLSpanElement>(null);
    const [shake, setShake] = useState(0);
    useEffect(
        () =>
            onDuel((event) => {
                if (event.type === 'denied' && event.who === 'you' && event.action === skill.action) setShake((n) => n + 1);
            }),
        [skill.action],
    );
    useLiveFrame(() => {
        const duel = session.duel;
        const left = Math.max(0, skill.readyAt(duel.fighters.you) - Math.max(duel.time, duel.phase === 'countdown' ? duel.phaseEndsAt : 0));
        const k = Math.min(1, left / skill.cooldown);
        if (cover.current) cover.current.style.background = k > 0 ? `conic-gradient(transparent ${(1 - k) * 360}deg, rgb(10 14 28 / 0.65) 0)` : 'none';
        if (count.current) count.current.textContent = left > 0 ? String(Math.ceil(left)) : '';
    });
    return (
        <button
            type="button"
            onClick={() => castSkill(skill.action, true)}
            aria-keyshortcuts={skill.key}
            aria-pressed={skill.action === 'haste' ? undefined : armed}
            aria-label={`${skill.name} (${skill.key}): ${skill.blurb}`}
            className={`group relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-slate-700 to-slate-900 text-blue-100 shadow-inner ring-2 transition hover:text-white ${
                armed ? 'ring-amber-300' : 'ring-slate-500/70 hover:ring-blue-300'
            }`}
        >
            <span key={shake} className={`h-8 w-8 ${shake ? 'motion-safe:animate-[hud-deny_0.25s_ease-in-out]' : ''}`}>
                {skill.icon}
            </span>
            <span ref={cover} aria-hidden className="pointer-events-none absolute inset-0 rounded-xl" />
            <span ref={count} aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-extrabold text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.9)]" />
            <span className="absolute bottom-0.5 left-1.5 text-[10px] font-bold leading-none text-white/90">{skill.key}</span>
            <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900/95 px-2 py-1 text-xs font-semibold text-white shadow group-hover:block">
                {skill.name} <span className="text-white/60">· {skill.blurb}</span>
            </span>
        </button>
    );
}

function SkillBar() {
    const [armed, setArmed] = useState<Action | null>(null);
    // The floor clears an armed skill when it is cast, so follow the session rather than our own clicks.
    useLiveFrame(() => {
        if (session.targeting !== armed) setArmed(session.targeting);
    });
    return (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-3">
            <p className="rounded-full bg-slate-900/80 px-3.5 py-1.5 text-center text-[11px] font-medium text-white/90 shadow ring-1 ring-white/10">
                {armed ? (
                    <>Tap or click where to {armed === 'throw' ? 'throw' : 'blink'} · Esc to cancel</>
                ) : (
                    <>
                        <span className="hidden lg:inline">
                            Right-click to move · <b>Q</b> throw at the cursor · <b>D</b> blink · <b>F</b> haste
                        </span>
                        <span className="lg:hidden">Tap to move · tap a skill, then tap where to aim</span>
                    </>
                )}
            </p>
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-gradient-to-b from-slate-800/95 to-slate-950/95 p-2 shadow-2xl ring-1 ring-white/10">
                {SKILLS.map((skill) => (
                    <SkillButton key={skill.action} skill={skill} armed={armed === skill.action} />
                ))}
            </div>
        </div>
    );
}

function useHotkeys() {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            if (e.key === 'Escape') {
                session.targeting = null;
                return;
            }
            const skill = SKILLS.find((s) => s.key === e.key.toUpperCase());
            if (!skill) return;
            e.preventDefault();
            session.targeting = null;
            castSkill(skill.action, false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
}

/** "You were hit" edge flash. */
function HitFlash() {
    const reducedMotion = usePrefersReducedMotion();
    const [hits, setHits] = useState(0);
    useEffect(() => onDuel((event) => event.type === 'hit' && event.who === 'you' && setHits((n) => n + 1)), []);
    if (!hits || reducedMotion) return null;
    return (
        <div
            key={hits}
            aria-hidden
            className="pointer-events-none absolute inset-0 animate-[hud-hit_0.45s_ease-out_forwards] bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(220_38_38/0.45))] opacity-0"
        />
    );
}

/** Everything over the pit during a match: scoreboard, banners, skills and the way out. */
export default function DuelHud({ onLeave }: { onLeave: () => void }) {
    const [round, setRound] = useState(session.duel.round);
    const [wins, setWins] = useState({ ...session.duel.wins });
    const [message, setMessage] = useState<string | null>(null);
    useHotkeys();

    useEffect(() => {
        let clear = 0;
        const show = (text: string, seconds: number) => {
            setMessage(text);
            window.clearTimeout(clear);
            clear = window.setTimeout(() => setMessage(null), seconds * 1000);
        };
        const off = onDuel((event) => {
            if (event.type === 'roundStart') {
                // Also on a rematch, where the HUD stays up but the match starts over.
                setRound(event.round);
                setWins({ ...session.duel.wins });
                setMessage(null);
            }
            if (event.type === 'fight') show('Fight!', 0.8);
            if (event.type === 'roundOver') {
                setWins({ ...session.duel.wins });
                if (session.duel.phase !== 'matchOver') show(event.winner === 'you' ? 'Round to you' : 'Round to the bot', 2.4);
            }
        });
        return () => {
            off();
            window.clearTimeout(clear);
        };
    }, []);

    return (
        <div className="pointer-events-none absolute inset-0 z-40 select-none">
            <HitFlash />
            <Scoreboard round={round} wins={wins} />
            <Banner message={message} />
            <SkillBar />
            <button
                type="button"
                onClick={onLeave}
                aria-label="Leave the duel"
                className="pointer-events-auto absolute bottom-4 left-3 rounded-full bg-white/90 px-3.5 py-2 text-sm font-semibold text-blue-500 shadow-md ring-1 ring-blue-500/20 transition hover:bg-white sm:left-4 sm:px-4"
            >
                ← Leave<span className="hidden sm:inline"> duel</span>
            </button>
        </div>
    );
}
