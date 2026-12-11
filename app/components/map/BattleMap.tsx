'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { resetCombat } from './combat';
import { mapStore } from './mapStore';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import CameraRig from './scene/CameraRig';
import World from './scene/World';
import MapOverlay from './overlay/MapOverlay';
import MapLoading from './MapLoading';
import { usePalette } from './theme';

/** In on-demand mode, redraw whenever the map state changes. */
function InvalidateOnChange() {
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => mapStore.subscribe(() => invalidate()), [invalidate]);
    return null;
}

export default function BattleMap() {
    const reducedMotion = usePrefersReducedMotion();
    const palette = usePalette();
    const wrapper = useRef<HTMLDivElement>(null);
    const [onScreen, setOnScreen] = useState(true);
    // Keep the loading state up until three.js has drawn its first frame.
    const [ready, setReady] = useState(false);

    useEffect(() => {
        mapStore.reset();
        resetCombat();
    }, []);

    // Stop rendering while the map is scrolled out of view.
    useEffect(() => {
        const el = wrapper.current;
        if (!el) return;
        const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const frameloop = !onScreen ? 'never' : reducedMotion ? 'demand' : 'always';

    return (
        // Right-click moves the hero, as in the genre, so the browser menu stays out of the way.
        <div ref={wrapper} className="absolute inset-0" onContextMenu={(e) => e.preventDefault()}>
            <Canvas
                frameloop={frameloop}
                shadows
                dpr={[1, 1.75]}
                camera={{ fov: 38, near: 1, far: 600, position: [-32, 60, 70] }}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                className="touch-manipulation"
                onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))}
            >
                <InvalidateOnChange />
                <CameraRig reducedMotion={reducedMotion} />
                <World reducedMotion={reducedMotion} />
            </Canvas>
            <MapOverlay />
            <div
                aria-hidden={ready}
                style={{ background: palette.backdrop }}
                className={`absolute inset-0 z-50 transition-opacity duration-500 motion-reduce:transition-none ${
                    ready ? 'pointer-events-none opacity-0' : 'opacity-100'
                }`}
            >
                <MapLoading />
            </div>
        </div>
    );
}
