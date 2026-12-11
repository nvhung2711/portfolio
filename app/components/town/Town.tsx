'use client';

// The 3D town. Loaded only in the browser; the overlay (welcome, panels, nav) is plain HTML
// rendered by HomeTown, so content is there before three.js arrives.

import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../map/usePrefersReducedMotion';
import { useTownPalette } from './palette';
import Buildings from './scene/Buildings';
import CameraRig from './scene/CameraRig';
import Hero from './scene/Hero';
import Island from './scene/Island';
import Nature from './scene/Nature';
import Signs from './scene/Signs';
import { townStore } from './store';

/** In on-demand mode (reduced motion), redraw whenever the town state changes. */
function InvalidateOnChange() {
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => townStore.subscribe(() => invalidate()), [invalidate]);
    useEffect(() => {
        const onKey = () => invalidate();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [invalidate]);
    return null;
}

function Lights() {
    const palette = useTownPalette();
    return (
        <>
            <hemisphereLight args={[palette.sky, palette.groundLight, palette.hemiIntensity]} />
            <fog attach="fog" args={[palette.fog, 140, 420]} />
            <directionalLight
                position={[-40, 60, 35]}
                color={palette.sun}
                intensity={palette.sunIntensity}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-50}
                shadow-camera-right={50}
                shadow-camera-top={50}
                shadow-camera-bottom={-50}
                shadow-camera-near={10}
                shadow-camera-far={180}
                shadow-bias={-0.0004}
                shadow-normalBias={0.04}
            />
        </>
    );
}

export default function Town({ onReady }: { onReady: () => void }) {
    const reducedMotion = usePrefersReducedMotion();
    const wrapper = useRef<HTMLDivElement>(null);
    const [onScreen, setOnScreen] = useState(true);

    useEffect(() => {
        const el = wrapper.current;
        if (!el) return;
        const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const frameloop = !onScreen ? 'never' : reducedMotion ? 'demand' : 'always';

    return (
        <div ref={wrapper} className="absolute inset-0" onContextMenu={(e) => e.preventDefault()}>
            <Canvas
                frameloop={frameloop}
                shadows
                dpr={[1, 1.75]}
                camera={{ fov: 35, near: 1, far: 600, position: [0, 80, 60] }}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                className="touch-manipulation"
                onCreated={() => requestAnimationFrame(() => requestAnimationFrame(onReady))}
                onPointerMissed={() => {
                    if (townStore.get().hovered) townStore.set({ hovered: null });
                }}
            >
                <InvalidateOnChange />
                <Lights />
                <CameraRig reducedMotion={reducedMotion} />
                <Island reducedMotion={reducedMotion} />
                <Nature reducedMotion={reducedMotion} />
                <Buildings reducedMotion={reducedMotion} />
                <Hero reducedMotion={reducedMotion} />
                <Signs />
            </Canvas>
        </div>
    );
}
