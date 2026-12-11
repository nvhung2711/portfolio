// Best sprint scores, kept in localStorage and read through useSyncExternalStore, so the server
// render (no scores) and the first client render agree, and every reader updates on a new best.

import { useMemo, useSyncExternalStore } from 'react';

const KEY = 'abacus-best';
const listeners = new Set<() => void>();

export type Bests = Readonly<Record<string, number>>;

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

function parse(raw: string | null): Bests {
    if (!raw) return {};
    try {
        const value: unknown = JSON.parse(raw);
        if (value && typeof value === 'object') {
            return Object.fromEntries(
                Object.entries(value).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] >= 0),
            );
        }
    } catch {
        // A hand-edited or corrupt value counts as no scores yet.
    }
    return {};
}

export function useBests(): Bests {
    const raw = useSyncExternalStore(subscribe, read, () => null);
    return useMemo(() => parse(raw), [raw]);
}

export function saveBest(key: string, score: number) {
    const bests = parse(read());
    if ((bests[key] ?? -1) >= score) return;
    try {
        window.localStorage.setItem(KEY, JSON.stringify({ ...bests, [key]: score }));
    } catch {
        return; // Private mode or full storage: the score just isn't kept.
    }
    listeners.forEach((listener) => listener());
}
