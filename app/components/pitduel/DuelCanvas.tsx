'use client';

import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { Fog, MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { usePalette } from '../map/theme';
import { usePrefersReducedMotion } from '../map/usePrefersReducedMotion';
import { ARENA_RADIUS } from './rules';
import { act, advance, onDuel, session } from './session';
import Arena from './scene/Arena';
import Effects, { markMove } from './scene/Effects';
import Fighter from './scene/Fighter';
import Hatchets from './scene/Hatchets';
import DuelLoading from './DuelLoading';

// The camera looks down on the pit from the near side, steep enough that both halves read clearly.
const VIEW_DIR = new Vector3(0, 1, 0.62).normalize();
const FRAMED_RADIUS = ARENA_RADIUS + 2.4;
const LOOK_AT = new Vector3(0, 0, 0.6);

function Lights() {
    const palette = usePalette();
    return (
        <>
            <hemisphereLight args={[palette.sky, palette.groundLight, palette.hemiIntensity]} />
            <fog attach="fog" args={[palette.fog, 60, 140]} />
            <directionalLight
                position={[-18, 30, 14]}
                color={palette.sun}
                intensity={palette.sunIntensity}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-26}
                shadow-camera-right={26}
                shadow-camera-top={26}
                shadow-camera-bottom={-26}
                shadow-camera-near={5}
                shadow-camera-far={80}
                shadow-bias={-0.0004}
                shadow-normalBias={0.04}
            />
        </>
    );
}

/** Frames the whole pit at any screen shape, and shakes a little when you take a hit. */
function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
    const size = useThree((s) => s.size);
    const shake = useRef(0);

    useEffect(
        () =>
            onDuel((event) => {
                if (event.type === 'hit' && event.who === 'you') shake.current = 0.45;
            }),
        [],
    );

    useFrame((state, delta) => {
        const camera = state.camera as PerspectiveCamera;
        const aspect = size.width / size.height;
        const halfFov = MathUtils.degToRad(camera.fov / 2);
        // Room for the scoreboard above and the skill bar below, then fit the pit's width and depth.
        const vertical = (FRAMED_RADIUS * 1.22) / Math.tan(halfFov);
        const horizontal = FRAMED_RADIUS / (Math.tan(halfFov) * aspect);
        const distance = Math.max(vertical, horizontal);
        camera.position.copy(LOOK_AT).addScaledVector(VIEW_DIR, distance);
        if (!reducedMotion && shake.current > 0) {
            shake.current = Math.max(0, shake.current - delta);
            const k = shake.current * 0.9;
            camera.position.x += Math.sin(state.clock.elapsedTime * 61) * k;
            camera.position.z += Math.cos(state.clock.elapsedTime * 53) * k;
        }
        camera.lookAt(LOOK_AT);
        // Haze only what lies beyond the pit, however far back a tall screen puts the camera.
        const fog = state.scene.fog;
        if (fog instanceof Fog) {
            fog.near = distance * 1.15;
            fog.far = distance * 2.6;
        }
    });
    return null;
}

/** Runs the match: the bot thinks and the world moves, once per frame. */
function GameLoop() {
    useFrame((_, delta) => advance(Math.min(delta, 0.05)));
    return null;
}

/** An invisible floor that takes every click and tap: walk, aim, or cast an armed skill. */
function Controls() {
    const point = (e: ThreeEvent<PointerEvent>) => ({ x: e.point.x, z: e.point.z });
    return (
        <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.05, 0]}
            visible={false}
            onPointerMove={(e) => {
                session.aim = point(e);
            }}
            onPointerDown={(e) => {
                const p = point(e);
                session.aim = p;
                const armed = session.targeting;
                if (armed && e.nativeEvent.button === 0) {
                    session.targeting = null;
                    act(armed === 'throw' ? { type: 'throw', at: p } : { type: 'blink', toward: p });
                    return;
                }
                if (e.nativeEvent.button === 0 || e.nativeEvent.button === 2) {
                    act({ type: 'move', to: p });
                    if (session.running) markMove(p);
                }
            }}
        >
            <planeGeometry args={[120, 120]} />
        </mesh>
    );
}

export default function DuelCanvas() {
    const reducedMotion = usePrefersReducedMotion();
    const palette = usePalette();
    // Keep the loading cover up until three.js has drawn its first frame.
    const [ready, setReady] = useState(false);

    return (
        // Right-click walks, as in the genre, so the browser menu stays out of the way.
        <div className="absolute inset-0" onContextMenu={(e) => e.preventDefault()}>
            <Canvas
                shadows
                dpr={[1, 1.75]}
                camera={{ fov: 36, near: 1, far: 300, position: [0, 40, 25] }}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                className="touch-none"
                onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))}
            >
                <Lights />
                <CameraRig reducedMotion={reducedMotion} />
                <GameLoop />
                <Arena reducedMotion={reducedMotion} />
                <Fighter id="you" reducedMotion={reducedMotion} />
                <Fighter id="bot" reducedMotion={reducedMotion} />
                <Hatchets reducedMotion={reducedMotion} />
                <Effects reducedMotion={reducedMotion} />
                <Controls />
            </Canvas>
            <div
                aria-hidden={ready}
                style={{ background: palette.backdrop }}
                className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
            >
                <DuelLoading />
            </div>
        </div>
    );
}
