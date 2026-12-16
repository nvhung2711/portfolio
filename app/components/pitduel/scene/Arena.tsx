'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, type MeshStandardMaterial } from 'three';
import { usePalette } from '../../map/theme';
import { seededRandom } from '../../map/world';
import { ARENA_RADIUS, LINE_HALF_WIDTH } from '../rules';

const RIM_INNER = ARENA_RADIUS + 1.3;
const RIM_OUTER = 24;
const RIM_HEIGHT = 1.5;
const WALL_BLOCKS = 30;

/** Lantern posts along the line, inside the wall. */
const LANTERN_XS = Array.from({ length: 11 }, (_, i) => -11 + i * 2.2);

function Lanterns({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const glows = useRef<(MeshStandardMaterial | null)[]>([]);
    useFrame((state) => {
        if (reducedMotion) return;
        const t = state.clock.elapsedTime;
        glows.current.forEach((m, i) => {
            if (m) m.emissiveIntensity = 1.5 + Math.sin(t * 7.3 + i * 1.7) * 0.18 + Math.sin(t * 13 + i) * 0.1;
        });
    });
    return (
        <group>
            {/* The line itself: a faint glowing strip on the floor with darker edges. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <planeGeometry args={[ARENA_RADIUS * 2, LINE_HALF_WIDTH * 2]} />
                <meshBasicMaterial color={palette.flame} transparent opacity={0.16} depthWrite={false} />
            </mesh>
            {[-1, 1].map((s) => (
                <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, s * LINE_HALF_WIDTH]}>
                    <planeGeometry args={[ARENA_RADIUS * 2, 0.08]} />
                    <meshBasicMaterial color={palette.flame} transparent opacity={0.55} depthWrite={false} />
                </mesh>
            ))}
            {LANTERN_XS.map((x, i) => (
                <group key={x} position={[x, 0, 0]}>
                    <mesh position={[0, 0.12, 0]} castShadow>
                        <cylinderGeometry args={[0.32, 0.4, 0.24, 8]} />
                        <meshStandardMaterial color={palette.stoneDark} flatShading />
                    </mesh>
                    <mesh position={[0, 1.1, 0]} castShadow>
                        <cylinderGeometry args={[0.09, 0.11, 1.9, 6]} />
                        <meshStandardMaterial color={palette.trunk} />
                    </mesh>
                    <mesh position={[0, 2.2, 0]} castShadow>
                        <boxGeometry args={[0.56, 0.6, 0.56]} />
                        <meshStandardMaterial
                            ref={(m) => {
                                glows.current[i] = m;
                            }}
                            color="#fff1cf"
                            emissive={palette.flame}
                            emissiveIntensity={1.5}
                        />
                    </mesh>
                    <mesh position={[0, 2.56, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                        <coneGeometry args={[0.26, 0.22, 4]} />
                        <meshStandardMaterial color={palette.stoneDark} flatShading />
                    </mesh>
                    {/* Warm pool of light on the floor. */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
                        <circleGeometry args={[1.1, 20]} />
                        <meshBasicMaterial color={palette.flame} transparent opacity={0.18} depthWrite={false} />
                    </mesh>
                </group>
            ))}
            {[-7, 0, 7].map((x) => (
                <pointLight key={x} position={[x, 2.4, 0]} color={palette.flame} intensity={9} distance={9} decay={2} />
            ))}
        </group>
    );
}

function Wall() {
    const palette = usePalette();
    return (
        <group>
            {/* Inner face of the rim, seen between the blocks. */}
            <mesh position={[0, RIM_HEIGHT / 2, 0]}>
                <cylinderGeometry args={[RIM_INNER, RIM_INNER, RIM_HEIGHT, 48, 1, true]} />
                <meshStandardMaterial color={palette.stoneDark} side={BackSide} flatShading />
            </mesh>
            {Array.from({ length: WALL_BLOCKS }, (_, i) => {
                const a = (i / WALL_BLOCKS) * Math.PI * 2;
                const r = ARENA_RADIUS + 0.65;
                const tall = 1.25 + (i % 3) * 0.16;
                return (
                    <mesh key={i} position={[Math.cos(a) * r, tall / 2, Math.sin(a) * r]} rotation={[0, -a, 0]} castShadow receiveShadow>
                        <boxGeometry args={[1.3, tall, 2.55]} />
                        <meshStandardMaterial color={i % 2 ? palette.stone : palette.stoneDark} flatShading />
                    </mesh>
                );
            })}
        </group>
    );
}

/** Grassy ground around the pit, raised so the pit reads as sunken, with trees and rocks on top. */
function Rim() {
    const palette = usePalette();
    const scenery = useMemo(() => {
        const random = seededRandom(11);
        const trees: { x: number; z: number; s: number }[] = [];
        const rocks: { x: number; z: number; s: number; r: number }[] = [];
        for (let i = 0; i < 34; i++) {
            const a = (i / 34) * Math.PI * 2 + random() * 0.15;
            const r = RIM_INNER + 2.6 + random() * (RIM_OUTER - RIM_INNER - 4);
            trees.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.8 + random() * 0.6 });
        }
        for (let i = 0; i < 12; i++) {
            const a = random() * Math.PI * 2;
            const r = RIM_INNER + 1 + random() * 2;
            rocks.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.4 + random() * 0.5, r: random() * Math.PI });
        }
        return { trees, rocks };
    }, []);
    return (
        <group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, RIM_HEIGHT, 0]} receiveShadow>
                <ringGeometry args={[RIM_INNER, RIM_OUTER, 64]} />
                <meshStandardMaterial color={palette.grass} roughness={1} />
            </mesh>
            {/* The tabletop's soil sides. */}
            <mesh position={[0, RIM_HEIGHT - 2.6, 0]}>
                <cylinderGeometry args={[RIM_OUTER, RIM_OUTER - 0.6, 5.2, 64, 1, true]} />
                <meshStandardMaterial color={palette.earth} roughness={1} />
            </mesh>
            {scenery.trees.map((t, i) => (
                <group key={i} position={[t.x, RIM_HEIGHT, t.z]} scale={t.s}>
                    <mesh position={[0, 0.5, 0]} castShadow>
                        <cylinderGeometry args={[0.18, 0.24, 1, 5]} />
                        <meshStandardMaterial color={palette.trunk} />
                    </mesh>
                    <mesh position={[0, 1.9, 0]} castShadow>
                        <coneGeometry args={[1.25, 2.4, 7]} />
                        <meshStandardMaterial color={i % 3 ? palette.leaf : palette.leafDark} flatShading />
                    </mesh>
                    <mesh position={[0, 3, 0]} castShadow>
                        <coneGeometry args={[0.9, 1.7, 7]} />
                        <meshStandardMaterial color={i % 3 ? palette.leaf : palette.leafDark} flatShading />
                    </mesh>
                </group>
            ))}
            {scenery.rocks.map((r, i) => (
                <mesh key={i} position={[r.x, RIM_HEIGHT + r.s * 0.3, r.z]} rotation={[r.r, r.r * 2, 0]} scale={r.s} castShadow>
                    <dodecahedronGeometry args={[1, 0]} />
                    <meshStandardMaterial color={palette.stone} flatShading />
                </mesh>
            ))}
        </group>
    );
}

function Floor() {
    const palette = usePalette();
    // A few worn patches, so the floor is not one flat colour.
    const patches = useMemo(() => {
        const random = seededRandom(5);
        return Array.from({ length: 16 }, () => {
            const a = random() * Math.PI * 2;
            const r = 2 + random() * (ARENA_RADIUS - 4);
            return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 1 + random() * 2.2 };
        });
    }, []);
    return (
        <group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <circleGeometry args={[RIM_INNER, 64]} />
                <meshStandardMaterial color={palette.lane} roughness={1} />
            </mesh>
            {patches.map((p, i) => (
                <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.01, p.z]} receiveShadow>
                    <circleGeometry args={[p.s, 18]} />
                    <meshStandardMaterial color={i % 2 ? palette.earth : palette.clearing} transparent opacity={0.16} depthWrite={false} roughness={1} />
                </mesh>
            ))}
            {/* Darker band at the foot of the wall. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                <ringGeometry args={[ARENA_RADIUS - 1.2, RIM_INNER, 64]} />
                <meshBasicMaterial color={palette.ink} transparent opacity={0.12} depthWrite={false} />
            </mesh>
        </group>
    );
}

export default function Arena({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <group>
            <Floor />
            <Wall />
            <Rim />
            <Lanterns reducedMotion={reducedMotion} />
        </group>
    );
}
