'use client';

import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
    EARTH_BEADS,
    abacusValue,
    flickHeaven,
    placeName,
    pushEarth,
    rodDigit,
    setRodDigit,
    type Abacus as AbacusState,
} from './soroban';

// A UCMAS-style abacus drawn in SVG. Beads move by pointer (tap a bead and the beads beside it
// come along, as on a real abacus) or by keyboard: each rod is a slider, Up and Down change its
// digit, 0-9 set it, Left and Right move between rods.

const ROD_GAP = 60;
const PAD = 22;
const BEAD_H = 30;
const BEAD_W = 52;
const GAP = 3;

const HEAVEN_TOP = PAD;
const BAR_TOP = HEAVEN_TOP + BEAD_H * 2 + GAP * 2;
const BAR_H = 10;
const BAR_BOTTOM = BAR_TOP + BAR_H;
const EARTH_BOTTOM = BAR_BOTTOM + BEAD_H * (EARTH_BEADS + 1) + GAP * 2;
const HEIGHT = EARTH_BOTTOM + PAD;

const BEAD_PATH = (() => {
    const w = BEAD_W / 2;
    const h = BEAD_H / 2 - 1;
    const bevel = 13;
    return `M${-w},0 L${-w + bevel},${-h} L${w - bevel},${-h} L${w},0 L${w - bevel},${h} L${-w + bevel},${h} Z`;
})();

function heavenY(active: boolean): number {
    return active ? BAR_TOP - GAP - BEAD_H / 2 : HEAVEN_TOP + GAP + BEAD_H / 2;
}

function earthY(bead: number, active: boolean): number {
    return active
        ? BAR_BOTTOM + GAP + BEAD_H / 2 + bead * BEAD_H
        : EARTH_BOTTOM - GAP - BEAD_H / 2 - (EARTH_BEADS - 1 - bead) * BEAD_H;
}

type Props = {
    value: AbacusState;
    onChange: (next: AbacusState) => void;
    label: string;
    /** Prints the number under the frame, for lessons. The sprint hides it: reading beads is the skill. */
    showValue?: boolean;
    /** Lets keyboard users submit from a rod, as Enter would from a text field. */
    onEnter?: () => void;
};

export default function Abacus({ value, onChange, label, showValue = false, onEnter }: Props) {
    const rods = value.length;
    const width = PAD * 2 + rods * ROD_GAP;
    const [focused, setFocused] = useState<number | null>(null);
    // useId may contain characters that url(#...) references do not accept.
    const gradient = `abacus${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

    function press(event: PointerEvent, next: AbacusState) {
        if (event.button !== 0) return;
        event.preventDefault();
        onChange(next);
    }

    function handleKey(event: KeyboardEvent<SVGGElement>, index: number) {
        const digit = rodDigit(value[index]);
        const focusRod = (target: number) => {
            const svg = event.currentTarget.ownerSVGElement;
            svg?.querySelector<SVGGElement>(`[data-rod="${target}"]`)?.focus();
        };
        if (event.key === 'ArrowUp') onChange(setRodDigit(value, index, Math.min(9, digit + 1)));
        else if (event.key === 'ArrowDown') onChange(setRodDigit(value, index, Math.max(0, digit - 1)));
        else if (/^[0-9]$/.test(event.key)) onChange(setRodDigit(value, index, Number(event.key)));
        else if (event.key === 'ArrowLeft' && index > 0) focusRod(index - 1);
        else if (event.key === 'ArrowRight' && index < rods - 1) focusRod(index + 1);
        else if (event.key === 'Enter' && onEnter) onEnter();
        else return;
        event.preventDefault();
    }

    return (
        <figure className="w-full">
            <svg
                viewBox={`0 0 ${width} ${HEIGHT}`}
                className="block h-auto w-full touch-manipulation select-none"
                role="group"
                aria-label={label}
            >
                <defs>
                    <linearGradient id={`${gradient}-on`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#ffb3d4" />
                        <stop offset="0.45" stopColor="#ff5fa2" />
                        <stop offset="1" stopColor="#c8286e" />
                    </linearGradient>
                    <linearGradient id={`${gradient}-off`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#8d81b3" />
                        <stop offset="0.5" stopColor="#5f5488" />
                        <stop offset="1" stopColor="#40375f" />
                    </linearGradient>
                </defs>

                <rect x={4} y={4} width={width - 8} height={HEIGHT - 8} rx={14} fill="#120e24" stroke="#4a3d78" strokeWidth={8} />

                {value.map((rod, index) => {
                    const x = PAD + ROD_GAP * (index + 0.5);
                    const digit = rodDigit(rod);
                    return (
                        <g
                            key={index}
                            data-rod={index}
                            role="slider"
                            tabIndex={0}
                            aria-label={`${placeName(index, rods)} rod`}
                            aria-valuemin={0}
                            aria-valuemax={9}
                            aria-valuenow={digit}
                            className="outline-none"
                            onKeyDown={(event) => handleKey(event, index)}
                            onFocus={() => setFocused(index)}
                            onBlur={() => setFocused(null)}
                        >
                            {focused === index && (
                                <rect
                                    x={x - ROD_GAP / 2 + 3}
                                    y={PAD - 6}
                                    width={ROD_GAP - 6}
                                    height={HEIGHT - PAD * 2 + 12}
                                    rx={10}
                                    fill="none"
                                    stroke="#7cc4ff"
                                    strokeWidth={3}
                                />
                            )}
                            <line x1={x} x2={x} y1={PAD} y2={EARTH_BOTTOM} stroke="#9a93c0" strokeWidth={4} strokeLinecap="round" />

                            <Bead
                                x={x}
                                y={heavenY(rod.heaven)}
                                active={rod.heaven}
                                gradient={gradient}
                                onPointerDown={(event) => press(event, flickHeaven(value, index))}
                            />
                            {Array.from({ length: EARTH_BEADS }, (_, bead) => {
                                const active = bead < rod.earth;
                                return (
                                    <Bead
                                        key={bead}
                                        x={x}
                                        y={earthY(bead, active)}
                                        active={active}
                                        gradient={gradient}
                                        onPointerDown={(event) => press(event, pushEarth(value, index, bead))}
                                    />
                                );
                            })}
                        </g>
                    );
                })}

                <rect x={PAD - 6} y={BAR_TOP} width={width - PAD * 2 + 12} height={BAR_H} rx={3} fill="#e9e4f7" />
                {value.map((_, index) =>
                    (rods - 1 - index) % 3 === 0 ? (
                        <circle key={index} cx={PAD + ROD_GAP * (index + 0.5)} cy={BAR_TOP + BAR_H / 2} r={2.6} fill="#2a2147" />
                    ) : null,
                )}
            </svg>
            {showValue && (
                <figcaption className="mt-3 text-center text-sm text-white/70">
                    The abacus shows{' '}
                    <output className="font-poppins text-lg font-bold tabular-nums text-white" aria-live="polite">
                        {abacusValue(value).toLocaleString('en-AU')}
                    </output>
                </figcaption>
            )}
        </figure>
    );
}

type BeadProps = {
    x: number;
    y: number;
    active: boolean;
    gradient: string;
    onPointerDown: (event: PointerEvent) => void;
};

function Bead({ x, y, active, gradient, onPointerDown }: BeadProps) {
    return (
        <g
            style={{ transform: `translate(${x}px, ${y}px)` }}
            className="cursor-pointer motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
            onPointerDown={onPointerDown}
        >
            {/* A full-width hit area, so beads are easy to catch on a phone. */}
            <rect x={-ROD_GAP / 2} y={-BEAD_H / 2} width={ROD_GAP} height={BEAD_H} fill="transparent" />
            <path d={BEAD_PATH} fill={`url(#${gradient}-${active ? 'on' : 'off'})`} stroke={active ? '#8f1a4e' : '#2a2147'} strokeWidth={1.5} />
            <rect x={-BEAD_W / 2 + 14} y={-BEAD_H / 2 + 4} width={BEAD_W - 28} height={3} rx={1.5} fill="white" opacity={active ? 0.45 : 0.18} />
        </g>
    );
}
