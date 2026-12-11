import { useSyncExternalStore } from 'react';
import { palettes, type Palette, type ThemeId } from './palette';

const STORAGE_KEY = 'map-theme';
const DEFAULT_THEME: ThemeId = 'night';

let current: ThemeId | null = null;
const listeners = new Set<() => void>();

function read(): ThemeId {
    if (current) return current;
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        // 'dusk' was the old name for night; keep visitors who chose it on the dark look.
        current = saved === 'day' ? 'day' : saved === 'night' || saved === 'dusk' ? 'night' : DEFAULT_THEME;
    } catch {
        current = DEFAULT_THEME;
    }
    return current;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function setTheme(theme: ThemeId) {
    current = theme;
    try {
        window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
        // Private mode or storage disabled: keep the choice for this visit only.
    }
    listeners.forEach((listener) => listener());
}

export function useTheme(): ThemeId {
    return useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);
}

export function usePalette(): Palette {
    return palettes[useTheme()];
}
