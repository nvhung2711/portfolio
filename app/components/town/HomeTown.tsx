'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import MapErrorBoundary from '../map/MapErrorBoundary';
import TownOverlay from './overlay/TownOverlay';
import { useTownPalette } from './palette';
import { townStore } from './store';

// three.js and the scene load only in the browser, after the page is interactive.
const Town = dynamic(() => import('./Town'), { ssr: false });

/** Shown if WebGL is unavailable: the overlay still works, so just point to the plain page. */
function TownFallback() {
    return (
        <div className="absolute inset-x-0 top-1/3 flex justify-center px-4">
            <p className="max-w-md rounded-2xl bg-white/90 px-5 py-4 text-center text-slate-600 shadow">
                The 3D town {`couldn't`} start in this browser. Use the sections below, or{' '}
                <Link href="/overview" className="font-semibold text-blue-600 underline">
                    read everything on one page
                </Link>
                .
            </p>
        </div>
    );
}

/** The homepage: Harry's portfolio as a small harbour town. */
export default function HomeTown() {
    const palette = useTownPalette();
    const [ready, setReady] = useState(false);
    useEffect(() => townStore.reset(), []);
    return (
        <section
            aria-label="Harry's portfolio as a small town"
            className="relative h-svh w-full overflow-hidden transition-[background] duration-500"
            style={{ background: palette.backdrop }}
        >
            <div className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${ready ? 'opacity-100' : 'opacity-0'}`}>
                <MapErrorBoundary fallback={<TownFallback />}>
                    <Town onReady={() => setReady(true)} />
                </MapErrorBoundary>
            </div>
            {!ready && (
                <div role="status" className="pointer-events-none absolute inset-x-0 top-1/3 flex justify-center">
                    <span className="flex items-center gap-3 rounded-full bg-white/80 px-4 py-2 text-sm font-medium text-slate-600 shadow">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500/20 border-t-blue-500 motion-reduce:animate-none" />
                        Building the town…
                    </span>
                </div>
            )}
            <Link
                href="/overview"
                className="absolute left-3 top-3 z-[70] -translate-y-20 rounded-full bg-white px-4 py-2 text-sm font-semibold text-blue-600 shadow-md focus:translate-y-0"
            >
                Skip the town: read everything on one page
            </Link>
            <TownOverlay />
        </section>
    );
}
