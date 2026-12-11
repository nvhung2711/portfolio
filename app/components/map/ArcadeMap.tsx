'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import MapErrorBoundary from './MapErrorBoundary';
import MapLoading from './MapLoading';
import ThemeToggle from './ThemeToggle';
import { usePalette } from './theme';

// three.js and the scene load only in the browser, after the page is interactive.
const BattleMap = dynamic(() => import('./BattleMap'), {
    ssr: false,
    loading: () => <MapLoading />,
});

/** The arcade: "MOBA enjoyer", Harry's own mini MOBA, a playable extra off the town square. */
const ArcadeMap = () => {
    const palette = usePalette();
    return (
        <section
            aria-label="Arcade: MOBA enjoyer, a playable mini MOBA"
            className="relative h-svh w-full overflow-hidden transition-[background] duration-500"
            style={{ background: palette.backdrop }}
        >
            <MapErrorBoundary>
                <BattleMap />
            </MapErrorBoundary>

            <div className="absolute bottom-4 right-4 z-[60] flex gap-2">
                <ThemeToggle />
                <Link
                    href="/"
                    className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-blue-500 shadow-md ring-1 ring-blue-500/20 backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                >
                    ← Back to town
                </Link>
            </div>
        </section>
    );
};

export default ArcadeMap;
