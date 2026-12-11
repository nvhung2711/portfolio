'use client';

import { setTheme, useTheme } from './theme';

/** Switches the map between the daytime and night looks. */
export default function ThemeToggle() {
    const theme = useTheme();
    const next = theme === 'night' ? 'day' : 'night';
    return (
        <button
            type="button"
            onClick={() => setTheme(next)}
            aria-label={`Switch the map to ${next} colours`}
            className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-blue-500 shadow-md ring-1 ring-blue-500/20 backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        >
            {theme === 'night' ? '☀ Day' : '☾ Night'}
        </button>
    );
}
