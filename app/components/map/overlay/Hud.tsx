'use client';

// The game-style HUD: portrait, skills (Q W E R), section "items" (1-6) and recall at the bottom;
// minimap and match stats bottom right. Desktop only (lg and up); phones keep the nav and cards.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { experiences, projects } from '@/app/constants';
import { GOLD_PER_LAST_HIT, MAX_FOCUS, MAX_HP, SKILLS, combat, onCombat, requestCast, type SkillKey } from '../combat';
import { RECALL_MS, panelOpen, cameraLive, centerOnHero, focusRegion, heroLive, lookAt, recall, useMapState, walkTo } from '../mapStore';
import { usePalette } from '../theme';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import {
    BASE_CENTER,
    LANE_PATHS,
    LANE_STRUCTURES,
    MAP_SIZE,
    RIVAL_CENTER,
    RIVER_PATH,
    RIVER_WIDTH,
    WALL_PATHS,
    type RegionId,
    type Vec2,
} from '../world';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// Sections: the inventory slots, keys 1-6 ------------------------------------------

interface Section {
    key: string;
    region: RegionId;
    name: string;
    where: string;
    icon: ReactNode;
}

const SECTIONS: Section[] = [
    {
        key: '1',
        region: 'career',
        name: 'Career',
        where: 'Top lane',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <path d="M7 21h10M8 21l1-11h6l1 11M7 10h10l1-4h-2V4h-2v2h-4V4H8v2H6z" />
            </svg>
        ),
    },
    {
        key: '2',
        region: 'projects',
        name: 'Projects',
        where: 'Mid lane',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <path d="M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 18 3-18" />
            </svg>
        ),
    },
    {
        key: '3',
        region: 'about',
        name: 'About',
        where: 'Bot lane',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7" />
            </svg>
        ),
    },
    {
        key: '4',
        region: 'contact',
        name: 'Contact',
        where: 'River',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
            </svg>
        ),
    },
    {
        key: '5',
        region: 'skills',
        name: 'Skills',
        where: 'Jungle',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 1 1.5 1.5 2 2 2 0-2.5-.5-4.5 1-7z" />
            </svg>
        ),
    },
    {
        key: '6',
        region: 'objectives',
        name: 'Now',
        where: 'River pits',
        icon: (
            <svg viewBox="0 0 24 24" {...stroke}>
                <circle cx="12" cy="12" r="3.2" />
                <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
            </svg>
        ),
    },
];


function SectionSlot({ section }: { section: Section }) {
    const active = useMapState((s) => s.activeRegion === section.region);
    return (
        <button
            type="button"
            onClick={() => focusRegion(section.region)}
            aria-keyshortcuts={section.key}
            aria-label={`${section.name}, ${section.where} (${section.key})`}
            className={`group relative flex h-[34px] w-[34px] items-center justify-center rounded-md bg-gradient-to-b from-slate-700 to-slate-900 text-blue-100 ring-1 transition hover:text-white ${
                active ? 'ring-2 ring-amber-300' : 'ring-slate-500/70 hover:ring-blue-300'
            }`}
        >
            <span className="h-[18px] w-[18px]">{section.icon}</span>
            <span className="absolute bottom-px left-0.5 text-[9px] font-bold leading-none text-white/80">{section.key}</span>
            <Tooltip>
                {section.name} <span className="text-white/60">· {section.where}</span>
            </Tooltip>
        </button>
    );
}

function Tooltip({ children }: { children: ReactNode }) {
    return (
        <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900/95 px-2 py-1 text-xs font-semibold text-white shadow group-hover:block">
            {children}
        </span>
    );
}

// Skills: Q W E R -------------------------------------------------------------------

const SKILL_ICONS: Record<SkillKey, ReactNode> = {
    Q: (
        <svg viewBox="0 0 24 24" {...stroke}>
            <path d="M13 2 5 14h6l-1 8 8-12h-6z" />
        </svg>
    ),
    W: (
        <svg viewBox="0 0 24 24" {...stroke}>
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3.5" />
            <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" />
        </svg>
    ),
    E: (
        <svg viewBox="0 0 24 24" {...stroke}>
            <path d="m4 6 6 6-6 6M12 6l6 6-6 6" />
        </svg>
    ),
    R: (
        <svg viewBox="0 0 24 24" {...stroke}>
            <path d="M21 3 9.5 14.5" />
            <path d="M14 3.5 8 9.5M20.5 10l-6 6" />
            <circle cx="7" cy="17" r="4" />
        </svg>
    ),
};

function SkillButton({ skillKey, disabled }: { skillKey: SkillKey; disabled: boolean }) {
    const skill = SKILLS.find((s) => s.key === skillKey) as (typeof SKILLS)[number];
    const [cooldown, setCooldown] = useState<{ id: number; seconds: number } | null>(null);
    const [shake, setShake] = useState(0);
    useEffect(
        () =>
            onCombat((event) => {
                if (event.type === 'cast' && event.key === skillKey) setCooldown((c) => ({ id: (c?.id ?? 0) + 1, seconds: event.cooldown }));
                if (event.type === 'denied' && event.key === skillKey) setShake((n) => n + 1);
            }),
        [skillKey],
    );
    const big = skillKey === 'R';
    return (
        <button
            type="button"
            onClick={() => requestCast(skillKey)}
            disabled={disabled}
            aria-keyshortcuts={skillKey}
            aria-label={`${skill.name} (${skillKey}): ${skill.blurb}`}
            className={`group relative flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-slate-700 to-slate-900 text-blue-100 shadow-inner ring-2 ring-slate-500/70 transition hover:-translate-y-0.5 hover:text-white hover:ring-blue-300 disabled:opacity-50 disabled:hover:translate-y-0 ${
                big ? 'h-14 w-14' : 'h-12 w-12'
            }`}
        >
            <span key={`icon-${shake}`} className={`${big ? 'h-8 w-8' : 'h-7 w-7'} ${shake ? 'motion-safe:animate-[hud-deny_0.25s_ease-in-out]' : ''}`}>
                {SKILL_ICONS[skillKey]}
            </span>
            {cooldown && (
                <span key={`cooldown-${cooldown.id}`} aria-hidden className="hud-cooldown pointer-events-none absolute inset-0 rounded-lg" style={{ animationDuration: `${cooldown.seconds}s` }} />
            )}
            <span className="absolute bottom-0.5 left-1 text-[10px] font-bold leading-none text-white/90">{skillKey}</span>
            <span className="absolute bottom-0.5 right-1 text-[9px] font-bold leading-none text-blue-200/90">{skill.cost}</span>
            <Tooltip>
                {skill.name} <span className="text-white/60">· {disabled ? 'Off with reduced motion' : skill.blurb}</span>
            </Tooltip>
        </button>
    );
}

// Bars ------------------------------------------------------------------------------

/** A resource bar redrawn every animation frame from combat state, without React renders. */
function LiveBar({ label, read, max, from, to }: { label: string; read: () => number; max: number; from: string; to: string }) {
    const fill = useRef<HTMLDivElement>(null);
    const text = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        let frame = 0;
        let shown = -1;
        const tick = () => {
            const value = Math.round(read());
            if (value !== shown) {
                shown = value;
                if (fill.current) fill.current.style.transform = `scaleX(${value / max})`;
                if (text.current) text.current.textContent = `${label} ${value} / ${max}`;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [label, read, max]);
    return (
        <div className="relative h-3.5 overflow-hidden rounded-sm bg-slate-950/80 ring-1 ring-black/40">
            <div ref={fill} className="h-full origin-left transition-transform duration-150" style={{ background: `linear-gradient(${from}, ${to})` }} />
            <span ref={text} className="absolute inset-0 flex items-center justify-center text-[9px] font-bold leading-none tracking-wide text-white [text-shadow:0_1px_1px_rgb(0_0_0/0.8)]">
                {label} {max} / {max}
            </span>
        </div>
    );
}

const readHp = () => combat.hp;
const readFocus = () => combat.focus;

const LEVEL = experiences.length + projects.length;

/** B: channel back to base, as in the genre. */
function RecallButton() {
    const recalling = useMapState((s) => s.recallAt !== null);
    return (
        <button
            type="button"
            onClick={recall}
            aria-keyshortcuts="B"
            aria-label="Recall to base (B)"
            title="Recall · Back to base"
            className={`group relative flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-full bg-gradient-to-b from-slate-700 to-slate-900 text-blue-100 ring-2 transition hover:text-white ${
                recalling ? 'ring-blue-300' : 'ring-slate-500/70 hover:ring-blue-300'
            }`}
        >
            <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
                <path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5" />
            </svg>
            <span className="absolute -bottom-1 -right-1 rounded bg-slate-900 px-1 text-[9px] font-bold leading-3 text-white ring-1 ring-slate-500">B</span>
        </button>
    );
}

/** Channel progress, shown over the ability bar while recalling. */
function RecallChannel() {
    const recallAt = useMapState((s) => s.recallAt);
    const fill = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (recallAt === null) return;
        let frame = 0;
        const tick = () => {
            const k = Math.min(1, (performance.now() - recallAt) / RECALL_MS);
            if (fill.current) fill.current.style.transform = `scaleX(${k})`;
            if (k < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [recallAt]);
    if (recallAt === null) return null;
    return (
        <div role="status" className="absolute -top-11 left-1/2 w-56 -translate-x-1/2 rounded-md bg-slate-900/90 px-2.5 py-1.5 shadow-lg ring-1 ring-white/10">
            <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-widest text-blue-100">Recalling</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-700">
                <div ref={fill} className="h-full origin-left rounded-full bg-gradient-to-r from-blue-300 to-blue-500" style={{ transform: 'scaleX(0)' }} />
            </div>
        </div>
    );
}

/** "Respawning in 3" while down, and a red edge flash on every hit. */
function CombatFeedback() {
    const [respawn, setRespawn] = useState<number | null>(null);
    const [hits, setHits] = useState(0);
    useEffect(
        () =>
            onCombat((event) => {
                if (event.type === 'hit') setHits((n) => n + 1);
                if (event.type === 'death') setRespawn(event.respawnIn);
                if (event.type === 'respawn') setRespawn(null);
            }),
        [],
    );
    useEffect(() => {
        if (respawn === null || respawn <= 1) return;
        const id = window.setTimeout(() => setRespawn((r) => (r === null ? null : r - 1)), 1000);
        return () => window.clearTimeout(id);
    }, [respawn]);
    return (
        <>
            {hits > 0 && (
                <div
                    key={`hit-${hits}`}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 animate-[hud-hit_0.45s_ease-out_forwards] bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(220_38_38/0.45))] opacity-0"
                />
            )}
            {respawn !== null && (
                <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/35 backdrop-grayscale">
                    <p className="rounded-xl bg-slate-900/85 px-6 py-3 text-center text-white shadow-xl ring-1 ring-white/10">
                        <span className="block text-xs font-bold uppercase tracking-widest text-red-300">You were defeated</span>
                        <span className="text-lg font-semibold">Respawning in {respawn}</span>
                    </p>
                </div>
            )}
        </>
    );
}

/** How to play, until the first skill is cast. Gives way to the recall bar. */
function ControlsHint() {
    const recalling = useMapState((s) => s.recallAt !== null);
    const reducedMotion = usePrefersReducedMotion();
    const [played, setPlayed] = useState(false);
    useEffect(() => onCombat((event) => event.type === 'cast' && setPlayed(true)), []);
    if (played || recalling) return null;
    return (
        <p className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/80 px-3.5 py-1.5 text-[11px] font-medium text-white/90 shadow ring-1 ring-white/10">
            Right-click to move · {reducedMotion ? 'skills are off with reduced motion' : <><b>Q W E R</b> cast at the cursor</>} · <b>1-6</b> sections · <b>B</b> recall
        </p>
    );
}

function AbilityBar() {
    // With a side panel open the bar moves right of it (panel 26.5rem + gap + half the bar),
    // and steps aside entirely where the panel, bar and minimap cannot all fit.
    const shifted = useMapState(panelOpen);
    const reducedMotion = usePrefersReducedMotion();
    return (
        <div
            className={`pointer-events-auto absolute bottom-4 hidden -translate-x-1/2 items-end gap-3 rounded-2xl bg-gradient-to-b from-slate-800/95 to-slate-950/95 p-2.5 pr-3 shadow-2xl ring-1 ring-white/10 lg:flex ${
                shifted ? 'left-[max(50%,calc(27.5rem+17.5rem))] max-[1279px]:!hidden' : 'left-1/2'
            }`}
        >
            <RecallChannel />
            <ControlsHint />
            {/* Portrait */}
            <div className="relative shrink-0 self-center">
                <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-700 ring-[3px] ring-amber-300/90">
                    <span className="text-2xl font-extrabold tracking-tight text-white">HN</span>
                </div>
                <span
                    title="Level: jobs plus projects shipped"
                    className="absolute -bottom-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-900 px-1 text-xs font-bold text-amber-300 ring-2 ring-amber-300/90"
                >
                    {LEVEL}
                </span>
            </div>
            <div className="flex flex-col gap-1.5">
                <div className="flex items-end gap-1.5">
                    {SKILLS.map((s) => (
                        <SkillButton key={s.key} skillKey={s.key} disabled={reducedMotion} />
                    ))}
                </div>
                <LiveBar label="HP" read={readHp} max={MAX_HP} from="#5eea8a" to="#1fa855" />
                <LiveBar label="FOCUS" read={readFocus} max={MAX_FOCUS} from="#6aa8ff" to="#2b5fd0" />
            </div>
            <span className="h-16 w-px self-center bg-white/15" />
            <nav aria-label="Sections" className="grid grid-cols-3 gap-1 self-center">
                {SECTIONS.map((s) => (
                    <SectionSlot key={s.key} section={s} />
                ))}
            </nav>
            <RecallButton />
        </div>
    );
}

// Match stats ----------------------------------------------------------------------

function formatClock(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Last hits, gold (passive income plus last-hit bounties) and the match clock. */
function Stats() {
    const [now, setNow] = useState({ clock: 0, lastHits: 0 });
    useEffect(() => {
        const started = performance.now();
        const id = window.setInterval(() => setNow({ clock: (performance.now() - started) / 1000, lastHits: combat.lastHits }), 250);
        return () => window.clearInterval(id);
    }, []);
    const gold = 500 + Math.floor(now.clock * 1.6) + now.lastHits * GOLD_PER_LAST_HIT;
    return (
        <div className="flex items-center gap-3 rounded-full bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold tabular-nums text-white shadow-lg ring-1 ring-white/10">
            <span title="Last hits" className="flex items-center gap-1">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-300" {...stroke}>
                    <path d="m14.5 4 5.5 5.5-9.5 9.5H5v-5.5zM4 20l3-3" />
                </svg>
                {now.lastHits}
            </span>
            <span title="Gold" className="flex items-center gap-1 text-amber-300">
                <span className="h-3 w-3 rounded-full bg-gradient-to-b from-amber-200 to-amber-500 ring-1 ring-amber-700/60" />
                {gold.toLocaleString('en-US')}
            </span>
            <span title="Match time" className="text-slate-200">
                {formatClock(now.clock)}
            </span>
        </div>
    );
}

// Minimap --------------------------------------------------------------------------

const HALF = MAP_SIZE / 2;
const points = (path: readonly Vec2[]) => path.map(([x, z]) => `${x},${z}`).join(' ');

function Minimap() {
    const palette = usePalette();
    const svg = useRef<SVGSVGElement>(null);
    const hero = useRef<SVGGElement>(null);
    const view = useRef<SVGPolygonElement>(null);
    const dragging = useRef(false);

    // Follow the hero and the camera without re-rendering React.
    useEffect(() => {
        let frame = 0;
        const tick = () => {
            hero.current?.setAttribute('transform', `translate(${heroLive.x} ${heroLive.z})`);
            const f = cameraLive.footprint;
            if (f.length === 4) view.current?.setAttribute('points', f.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' '));
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, []);

    const toWorld = (e: ReactPointerEvent<SVGSVGElement>): Vec2 => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * MAP_SIZE - HALF;
        const z = ((e.clientY - rect.top) / rect.height) * MAP_SIZE - HALF;
        return [Math.max(-HALF, Math.min(HALF, x)), Math.max(-HALF, Math.min(HALF, z))];
    };

    return (
        <div className="relative rounded-xl bg-slate-900/90 p-1.5 shadow-2xl ring-1 ring-white/10">
            <svg
                ref={svg}
                viewBox={`${-HALF} ${-HALF} ${MAP_SIZE} ${MAP_SIZE}`}
                className="block h-[148px] w-[148px] cursor-crosshair touch-none rounded-lg xl:h-[188px] xl:w-[188px]"
                role="img"
                aria-label="Minimap. Click to look, right-click to walk there."
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                    if (e.button === 2) {
                        walkTo(toWorld(e));
                        return;
                    }
                    dragging.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    lookAt(toWorld(e));
                }}
                onPointerMove={(e) => {
                    if (dragging.current) lookAt(toWorld(e));
                }}
                onPointerUp={() => {
                    dragging.current = false;
                }}
            >
                <rect x={-HALF} y={-HALF} width={MAP_SIZE} height={MAP_SIZE} fill={palette.grassDeep} />
                {WALL_PATHS.map((wall, i) => (
                    <polyline key={i} points={points(wall)} fill="none" stroke={palette.stoneDark} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
                ))}
                {Object.values(LANE_PATHS).map((path, i) => (
                    <polyline key={i} points={points(path)} fill="none" stroke={palette.lane} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                ))}
                <polyline points={points(RIVER_PATH)} fill="none" stroke={palette.water} strokeWidth={RIVER_WIDTH} strokeLinecap="round" />
                <circle cx={BASE_CENTER[0]} cy={BASE_CENTER[1]} r={7} fill={palette.blue} stroke={palette.white} strokeWidth={1.2} />
                <circle cx={RIVAL_CENTER[0]} cy={RIVAL_CENTER[1]} r={6.5} fill={palette.rival} stroke={palette.white} strokeWidth={1.2} />
                {LANE_STRUCTURES.map((s) => {
                    const color = s.side === 'home' ? palette.blue : palette.rival;
                    return s.role === 'gate' ? (
                        <rect key={s.id} x={s.position[0] - 2} y={s.position[1] - 2} width={4} height={4} transform={`rotate(45 ${s.position[0]} ${s.position[1]})`} fill={color} stroke={palette.white} strokeWidth={0.9} />
                    ) : (
                        <rect key={s.id} x={s.position[0] - 2.1} y={s.position[1] - 2.1} width={4.2} height={4.2} rx={0.8} fill={color} stroke={palette.white} strokeWidth={0.9} />
                    );
                })}
                <polygon ref={view} fill={palette.white} fillOpacity={0.08} stroke={palette.white} strokeWidth={0.9} strokeLinejoin="round" />
                <g ref={hero} transform={`translate(${heroLive.x} ${heroLive.z})`}>
                    <circle r={3.6} fill={palette.white} stroke={palette.blue} strokeWidth={1.6} />
                </g>
            </svg>
        </div>
    );
}

// Keyboard -------------------------------------------------------------------------

function useHotkeys(reducedMotion: boolean) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            // Only while the map fills most of the screen, so the keys never fight normal page use.
            if (window.scrollY > window.innerHeight / 2) return;
            const key = e.key.toUpperCase();
            const section = SECTIONS.find((s) => s.key === key);
            const skill = SKILLS.find((s) => s.key === key);
            if (section) {
                focusRegion(section.region);
            } else if (skill) {
                if (!reducedMotion) requestCast(skill.key);
            } else if (key === 'B') {
                recall();
            } else if (e.key === ' ') {
                e.preventDefault();
                centerOnHero();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [reducedMotion]);
}

export default function Hud() {
    const reducedMotion = usePrefersReducedMotion();
    useHotkeys(reducedMotion);
    return (
        <>
            <CombatFeedback />
            <AbilityBar />
            <div className="pointer-events-auto absolute bottom-[64px] right-4 hidden flex-col items-end gap-2 lg:flex">
                <Stats />
                <Minimap />
            </div>
        </>
    );
}
