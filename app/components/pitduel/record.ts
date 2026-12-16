// Wins and losses against each bot level, kept in localStorage and read through
// useSyncExternalStore, so the server render (no record) and the first client render agree.

import { useMemo, useSyncExternalStore } from 'react';
import type { Level } from './bot';

const KEY = 'pit-duel-record';
const listeners = new Set<() => void>();

export interface LevelRecord {
    wins: number;
    losses: number;
    /** Current run of match wins, and the longest so far. */
    streak: number;
    bestStreak: number;
}

export type DuelRecord = Readonly<Partial<Record<Level, LevelRecord>>>;

export const EMPTY_RECORD: LevelRecord = { wins: 0, losses: 0, streak: 0, bestStreak: 0 };

function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
}

function read(): string | null {
    try {
        return window.localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

const count = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

function parse(raw: string | null): DuelRecord {
    if (!raw) return {};
    try {
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== 'object') return {};
        const record: Partial<Record<Level, LevelRecord>> = {};
        for (const level of ['easy', 'medium', 'hard'] as const) {
            const entry = (value as Record<string, unknown>)[level];
            if (!entry || typeof entry !== 'object') continue;
            const e = entry as Record<string, unknown>;
            record[level] = { wins: count(e.wins), losses: count(e.losses), streak: count(e.streak), bestStreak: count(e.bestStreak) };
        }
        return record;
    } catch {
        return {}; // A hand-edited or corrupt value counts as no record yet.
    }
}

export function useDuelRecord(): DuelRecord {
    const raw = useSyncExternalStore(subscribe, read, () => null);
    return useMemo(() => parse(raw), [raw]);
}

export function saveResult(level: Level, won: boolean) {
    const record = parse(read());
    const before = record[level] ?? EMPTY_RECORD;
    const streak = won ? before.streak + 1 : 0;
    const next: LevelRecord = {
        wins: before.wins + (won ? 1 : 0),
        losses: before.losses + (won ? 0 : 1),
        streak,
        bestStreak: Math.max(before.bestStreak, streak),
    };
    try {
        window.localStorage.setItem(KEY, JSON.stringify({ ...record, [level]: next }));
    } catch {
        return; // Private mode or full storage: the result just isn't kept.
    }
    listeners.forEach((listener) => listener());
}
