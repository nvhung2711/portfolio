'use client';

// A small BLACKPINK concert in the middle of the plaza: a round black stage with pink lights,
// a glowing screen with the band's name and a beat equaliser, four dancers in sync and a crowd
// waving lightsticks. Everything is low-poly geometry built in code; the name is set in our own
// lettering on a canvas, not their official logo artwork.

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, CanvasTexture, SRGBColorSpace, type Group, type MeshStandardMaterial } from 'three';
import { PLAZA, STAGE_RADIUS } from '../townPlan';
import { useTownPalette } from '../palette';
import Crowd from './Crowd';
import { BEAT, BLACK, PINK, STAGE_TOP } from './concert';


interface Performer {
    x: number;
    z: number;
    hair: string;
    top: string;
    skirt: string;
    /** Long hair hangs further down the back. */
    long: boolean;
}

// A shallow V facing the crowd (+z), alternating black and pink outfits.
const PERFORMERS: Performer[] = [
    { x: -1.75, z: 0.1, hair: '#1b1418', top: BLACK, skirt: PINK, long: true },
    { x: -0.6, z: 0.75, hair: '#f0d29a', top: PINK, skirt: BLACK, long: true },
    { x: 0.6, z: 0.75, hair: '#5b3626', top: BLACK, skirt: PINK, long: false },
    { x: 1.75, z: 0.1, hair: '#7c1f3d', top: PINK, skirt: BLACK, long: true },
];

const SKIN = '#f2caa6';

function Dancer({ p, index, reducedMotion }: { p: Performer; index: number; reducedMotion: boolean }) {
    const body = useRef<Group>(null);
    const left = useRef<Group>(null);
    const right = useRef<Group>(null);

    useFrame(({ clock }) => {
        if (reducedMotion || !body.current || !left.current || !right.current) return;
        const t = clock.elapsedTime;
        const beat = (t / BEAT) * Math.PI;
        // Everyone hits the same move; the outer pair answers half a beat later, like a canon.
        const lag = index === 0 || index === 3 ? 0.5 : 0;
        const phase = beat - lag * Math.PI;
        body.current.position.y = STAGE_TOP + Math.abs(Math.sin(phase)) * 0.12;
        body.current.position.x = p.x + Math.sin(phase / 2) * 0.12;
        body.current.rotation.y = Math.sin(phase / 4) * 0.45;
        // Arms: a point to the sky every other bar, a wave otherwise.
        const bar = Math.floor(t / (BEAT * 8)) % 2 === 0;
        const swing = Math.sin(phase);
        left.current.rotation.z = bar ? 2.4 + swing * 0.25 : 0.5 + swing * 0.6;
        right.current.rotation.z = bar ? -0.5 - swing * 0.6 : -2.4 - swing * 0.25;
    });

    return (
        <group ref={body} position={[p.x, STAGE_TOP, p.z]} scale={0.62}>
            {/* Boots and legs. */}
            {[-0.14, 0.14].map((x) => (
                <group key={x}>
                    <mesh position={[x, 0.12, 0.04]} castShadow>
                        <boxGeometry args={[0.2, 0.24, 0.3]} />
                        <meshStandardMaterial color={BLACK} roughness={0.5} />
                    </mesh>
                    <mesh position={[x, 0.55, 0]} castShadow>
                        <capsuleGeometry args={[0.11, 0.5, 4, 8]} />
                        <meshStandardMaterial color={SKIN} roughness={0.7} />
                    </mesh>
                </group>
            ))}
            {/* Skirt and top. */}
            <mesh position={[0, 0.98, 0]} castShadow>
                <cylinderGeometry args={[0.26, 0.42, 0.34, 12]} />
                <meshStandardMaterial color={p.skirt} roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.36, 0]} castShadow>
                <capsuleGeometry args={[0.25, 0.32, 4, 10]} />
                <meshStandardMaterial color={p.top} roughness={0.6} />
            </mesh>
            {/* Arms pivot at the shoulders. */}
            <group ref={left} position={[-0.3, 1.58, 0]} rotation={[0, 0, 0.5]}>
                <mesh position={[0, -0.3, 0]} castShadow>
                    <capsuleGeometry args={[0.08, 0.42, 4, 8]} />
                    <meshStandardMaterial color={SKIN} roughness={0.7} />
                </mesh>
            </group>
            <group ref={right} position={[0.3, 1.58, 0]} rotation={[0, 0, -0.5]}>
                <mesh position={[0, -0.3, 0]} castShadow>
                    <capsuleGeometry args={[0.08, 0.42, 4, 8]} />
                    <meshStandardMaterial color={SKIN} roughness={0.7} />
                </mesh>
                {/* A headset mic would be lost at this size, so the right hand holds one. */}
                <mesh position={[0, -0.6, 0.06]}>
                    <sphereGeometry args={[0.07, 8, 6]} />
                    <meshStandardMaterial color="#c9c9d2" metalness={0.6} roughness={0.3} />
                </mesh>
            </group>
            {/* Head, eyes and hair. */}
            <mesh position={[0, 1.98, 0]} castShadow>
                <sphereGeometry args={[0.28, 16, 12]} />
                <meshStandardMaterial color={SKIN} roughness={0.7} />
            </mesh>
            {[-0.1, 0.1].map((x) => (
                <mesh key={x} position={[x, 1.99, 0.26]}>
                    <sphereGeometry args={[0.035, 8, 6]} />
                    <meshStandardMaterial color="#1b1418" />
                </mesh>
            ))}
            <mesh position={[0, 2.03, -0.03]} scale={[1.08, 0.9, 1.08]}>
                <sphereGeometry args={[0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={p.hair} roughness={0.55} />
            </mesh>
            <mesh position={[0, p.long ? 1.66 : 1.84, -0.17]}>
                <boxGeometry args={[0.54, p.long ? 0.72 : 0.36, 0.14]} />
                <meshStandardMaterial color={p.hair} roughness={0.55} />
            </mesh>
        </group>
    );
}

/** A cone of pink light from a truss tower, sweeping across the stage. */
function Spotlight({ x, reducedMotion }: { x: number; reducedMotion: boolean }) {
    const palette = useTownPalette();
    const beam = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (reducedMotion || !beam.current) return;
        beam.current.rotation.z = -Math.sign(x) * 0.5 + Math.sin(clock.elapsedTime * 1.3 + x) * 0.2;
    });
    return (
        <group position={[x, 4.4, -2.15]}>
            {/* Tilted in towards the dancers and forward, off the back of the stage. */}
            <group ref={beam} rotation={[-0.45, 0, -Math.sign(x) * 0.5]}>
                <mesh position={[0, -1.9, 0]}>
                    <coneGeometry args={[0.95, 3.8, 18, 1, true]} />
                    <meshBasicMaterial color={PINK} transparent opacity={palette.glow > 0 ? 0.22 : 0.1} blending={AdditiveBlending} depthWrite={false} />
                </mesh>
            </group>
        </group>
    );
}

/** Seven bars on the screen, bouncing to the beat. */
function Equaliser({ reducedMotion }: { reducedMotion: boolean }) {
    const bars = useRef<(Group | null)[]>([]);
    useFrame(({ clock }) => {
        if (reducedMotion) return;
        const t = clock.elapsedTime;
        bars.current.forEach((bar, i) => {
            if (!bar) return;
            const level = 0.35 + Math.abs(Math.sin((t / BEAT) * Math.PI + i * 0.9)) * 0.65 * (0.6 + 0.4 * Math.sin(t * 0.7 + i));
            bar.scale.y = Math.max(0.15, level);
        });
    });
    return (
        <group position={[0, STAGE_TOP + 0.32, -2.36]}>
            {Array.from({ length: 7 }, (_, i) => (
                // Each bar scales from a group at its base, so it grows upwards.
                <group
                    key={i}
                    ref={(g) => {
                        bars.current[i] = g;
                    }}
                    position={[(i - 3) * 0.46, 0, 0]}
                    scale={[1, 0.6, 1]}
                >
                    <mesh position={[0, 0.42, 0]}>
                        <boxGeometry args={[0.28, 0.84, 0.04]} />
                        <meshBasicMaterial color={PINK} />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

/** The screen's picture: the band's name in pink on black, high on the screen above the equaliser. */
function useScreenTexture() {
    const texture = useMemo(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 626;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#0d0b10';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ff8cc3';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const text = 'BLACKPINK';
            let size = 200;
            ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
            // Shrink to fit 88% of the width.
            size *= Math.min(1, (canvas.width * 0.88) / ctx.measureText(text).width);
            ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
            ctx.shadowColor = '#ff2d8a';
            ctx.shadowBlur = 24;
            ctx.fillText(text, canvas.width / 2, canvas.height * 0.3);
        }
        const map = new CanvasTexture(canvas);
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 4;
        return map;
    }, []);
    useEffect(() => () => texture.dispose(), [texture]);
    return texture;
}

export default function Stage({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    const picture = useScreenTexture();
    const screen = useRef<MeshStandardMaterial>(null);
    const night = palette.glow > 0;
    useFrame(({ clock }) => {
        if (reducedMotion || !screen.current) return;
        // The screen pulses on the beat.
        const pulse = Math.pow(Math.abs(Math.cos((clock.elapsedTime / BEAT) * Math.PI)), 6);
        screen.current.emissiveIntensity = (night ? 1.4 : 0.7) + pulse * 0.5;
    });

    const [cx, cz] = PLAZA.center;
    return (
        <group position={[cx, 0, cz]}>
            {/* The round stage, with a glowing pink rim. */}
            <mesh position={[0, STAGE_TOP / 2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[STAGE_RADIUS, STAGE_RADIUS + 0.15, STAGE_TOP, 32]} />
                <meshStandardMaterial color={BLACK} roughness={0.45} />
            </mesh>
            <mesh position={[0, STAGE_TOP + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[STAGE_RADIUS - 0.18, STAGE_RADIUS - 0.04, 48]} />
                <meshStandardMaterial color={PINK} emissive={PINK} emissiveIntensity={night ? 1.6 : 0.6} />
            </mesh>

            {/* Screen at the back, in a black frame, facing the crowd. */}
            <mesh position={[0, STAGE_TOP + 1.3, -2.5]} castShadow>
                <boxGeometry args={[4, 2.6, 0.22]} />
                <meshStandardMaterial color={BLACK} roughness={0.5} />
            </mesh>
            <mesh position={[0, STAGE_TOP + 1.3, -2.38]}>
                <planeGeometry args={[3.6, 2.2]} />
                <meshStandardMaterial ref={screen} map={picture} emissiveMap={picture} emissive="#ffffff" emissiveIntensity={night ? 1.4 : 0.7} roughness={0.4} />
            </mesh>
            <Equaliser reducedMotion={reducedMotion} />

            {/* Truss towers with lamps on top. */}
            {[-2.35, 2.35].map((x) => (
                <group key={x}>
                    <mesh position={[x, STAGE_TOP + 1.95, -2.15]} castShadow>
                        <boxGeometry args={[0.24, 3.9, 0.24]} />
                        <meshStandardMaterial color="#3a3642" metalness={0.5} roughness={0.4} />
                    </mesh>
                    <mesh position={[x, 4.45, -2.15]}>
                        <sphereGeometry args={[0.2, 10, 8]} />
                        <meshStandardMaterial color={PINK} emissive={PINK} emissiveIntensity={night ? 2 : 0.8} />
                    </mesh>
                    <Spotlight x={x} reducedMotion={reducedMotion} />
                </group>
            ))}

            {/* Speakers at the front corners. */}
            {[-2.25, 2.25].map((x) => (
                <group key={x} position={[x, STAGE_TOP, 1.45]} rotation={[0, -Math.sign(x) * 0.5, 0]}>
                    <mesh position={[0, 0.4, 0]} castShadow>
                        <boxGeometry args={[0.55, 0.8, 0.5]} />
                        <meshStandardMaterial color={BLACK} roughness={0.6} />
                    </mesh>
                    {[0.58, 0.2].map((y) => (
                        <mesh key={y} position={[0, y, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
                            <cylinderGeometry args={[0.15, 0.15, 0.03, 14]} />
                            <meshStandardMaterial color="#3a3642" />
                        </mesh>
                    ))}
                </group>
            ))}

            <Crowd reducedMotion={reducedMotion} />

            {PERFORMERS.map((p, i) => (
                <Dancer key={i} p={p} index={i} reducedMotion={reducedMotion} />
            ))}

            {/* At night the stage lights up the plaza. */}
            {night && <pointLight position={[0, 3.5, 1.5]} color={PINK} intensity={18} distance={14} decay={1.6} />}
        </group>
    );
}
