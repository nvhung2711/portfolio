'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import { usePalette } from '../theme';
import HealthBar from './HealthBar';
import { BASE_CENTER, BASE_RADIUS, RIVAL_CENTER, RIVAL_RADIUS } from '../world';

function Core({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const gem = useRef<Mesh>(null);
    const orbit = useRef<Group>(null);

    useFrame((state, delta) => {
        if (reducedMotion) return;
        const t = state.clock.elapsedTime;
        if (gem.current) {
            gem.current.rotation.y += delta * 0.6;
            gem.current.position.y = 5.2 + Math.sin(t * 1.4) * 0.35;
        }
        if (orbit.current) orbit.current.rotation.y -= delta * 0.9;
    });

    return (
        <group>
            {/* Stepped plinth */}
            <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[3.4, 3.8, 1.2, 6]} />
                <meshStandardMaterial color={palette.white} roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[2.4, 2.8, 0.6, 6]} />
                <meshStandardMaterial color={palette.blue} roughness={0.5} />
            </mesh>
            <mesh ref={gem} position={[0, 5.2, 0]} castShadow>
                <icosahedronGeometry args={[1.9, 0]} />
                <meshStandardMaterial
                    color={palette.blueLight}
                    emissive={palette.blue}
                    emissiveIntensity={1.4}
                    roughness={0.25}
                    flatShading
                />
            </mesh>
            <group ref={orbit} position={[0, 5.2, 0]}>
                {[0, 1, 2].map((i) => {
                    const a = (i / 3) * Math.PI * 2;
                    return (
                        <mesh key={i} position={[Math.cos(a) * 3.3, Math.sin(a * 2) * 0.5, Math.sin(a) * 3.3]}>
                            <octahedronGeometry args={[0.42, 0]} />
                            <meshStandardMaterial color={palette.white} emissive={palette.blueLight} emissiveIntensity={0.8} />
                        </mesh>
                    );
                })}
            </group>
            <pointLight position={[0, 5.2, 0]} color={palette.blueLight} intensity={60} distance={22} decay={2} />
            <HealthBar side="home" health={1} width={6} y={9.2} segments={6} />
        </group>
    );
}

export function HomeBase({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    return (
        <group position={[BASE_CENTER[0], 0, BASE_CENTER[1]]}>
            {/* Platform */}
            <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
                <cylinderGeometry args={[BASE_RADIUS, BASE_RADIUS + 0.6, 0.7, 8]} />
                <meshStandardMaterial color={palette.cream} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.72, 0]} receiveShadow>
                <cylinderGeometry args={[BASE_RADIUS - 1.2, BASE_RADIUS - 1.2, 0.06, 8]} />
                <meshStandardMaterial color={palette.blueMist} roughness={0.8} />
            </mesh>
            {/* Ring of pillars */}
            {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                const r = BASE_RADIUS - 0.6;
                return (
                    <group key={i} position={[Math.cos(a) * r, 0.7, Math.sin(a) * r]}>
                        <mesh position={[0, 1.1, 0]} castShadow>
                            <boxGeometry args={[0.8, 2.2, 0.8]} />
                            <meshStandardMaterial color={palette.white} />
                        </mesh>
                        <mesh position={[0, 2.45, 0]} castShadow>
                            <coneGeometry args={[0.6, 0.9, 4]} />
                            <meshStandardMaterial color={palette.blue} flatShading />
                        </mesh>
                    </group>
                );
            })}
            <group position={[-1.4, 0, 1.4]}>
                <Core reducedMotion={reducedMotion} />
            </group>
        </group>
    );
}

/** The opposing base in the far corner: a coral forge-crystal the lanes march towards. */
export function RivalBase({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const upper = useRef<Group>(null);
    const lower = useRef<Group>(null);
    useFrame((state, delta) => {
        if (reducedMotion) return;
        if (upper.current) upper.current.rotation.y += delta * 0.7;
        if (lower.current) {
            lower.current.rotation.y -= delta * 0.5;
            lower.current.position.y = 4.2 + Math.sin(state.clock.elapsedTime * 1.2) * 0.25;
        }
    });

    return (
        <group position={[RIVAL_CENTER[0], 0, RIVAL_CENTER[1]]}>
            <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
                <cylinderGeometry args={[RIVAL_RADIUS, RIVAL_RADIUS + 0.6, 0.7, 8]} />
                <meshStandardMaterial color={palette.cream} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.72, 0]} receiveShadow>
                <cylinderGeometry args={[RIVAL_RADIUS - 1.2, RIVAL_RADIUS - 1.2, 0.06, 8]} />
                <meshStandardMaterial color={palette.rivalLight} roughness={0.8} />
            </mesh>
            {/* Leaning obelisks */}
            {Array.from({ length: 6 }, (_, i) => {
                const a = (i / 6) * Math.PI * 2;
                const r = RIVAL_RADIUS - 0.9;
                return (
                    <group key={i} position={[Math.cos(a) * r, 0.7, Math.sin(a) * r]} rotation={[0, -a, 0.12]}>
                        <mesh position={[0, 1.3, 0]} castShadow>
                            <cylinderGeometry args={[0.35, 0.6, 2.6, 4]} />
                            <meshStandardMaterial color={palette.white} flatShading />
                        </mesh>
                        <mesh position={[0, 2.85, 0]} castShadow>
                            <octahedronGeometry args={[0.45, 0]} />
                            <meshStandardMaterial color={palette.rival} emissive={palette.rival} emissiveIntensity={0.5} flatShading />
                        </mesh>
                    </group>
                );
            })}
            {/* Forge: a stepped anvil-like plinth with two counter-rotating crystals */}
            <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
                <boxGeometry args={[4.6, 0.8, 4.6]} />
                <meshStandardMaterial color={palette.white} />
            </mesh>
            <mesh position={[0, 1.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <boxGeometry args={[3.2, 0.6, 3.2]} />
                <meshStandardMaterial color={palette.rivalDark} />
            </mesh>
            <group ref={lower} position={[0, 4.2, 0]}>
                <mesh castShadow>
                    <dodecahedronGeometry args={[1.5, 0]} />
                    <meshStandardMaterial color={palette.rival} emissive={palette.rival} emissiveIntensity={1.1} flatShading />
                </mesh>
            </group>
            <group ref={upper} position={[0, 6.4, 0]}>
                {[0, 1, 2].map((i) => (
                    <mesh key={i} rotation={[0, (i / 3) * Math.PI * 2, 0.5]} position={[Math.cos((i / 3) * Math.PI * 2) * 1.1, 0, Math.sin((i / 3) * Math.PI * 2) * 1.1]}>
                        <tetrahedronGeometry args={[0.55, 0]} />
                        <meshStandardMaterial color={palette.rivalLight} emissive={palette.rival} emissiveIntensity={0.8} flatShading />
                    </mesh>
                ))}
            </group>
            <pointLight position={[0, 4.5, 0]} color={palette.rival} intensity={50} distance={20} decay={2} />
            <HealthBar side="rival" health={0.72} width={6} y={9.2} segments={6} />
        </group>
    );
}
