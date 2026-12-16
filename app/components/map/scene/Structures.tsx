'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { usePalette } from '../theme';
import { LANE_STRUCTURES, type LaneStructure, type Side } from '../world';
import HealthBar from './HealthBar';

interface SideColors {
    main: string;
    dark: string;
    light: string;
}

function useSideColors(side: Side): SideColors {
    const palette = usePalette();
    return side === 'home'
        ? { main: palette.blue, dark: palette.blueDark, light: palette.blueLight }
        : { main: palette.rival, dark: palette.rivalDark, light: palette.rivalLight };
}

/** A lane tower: stone footing, tapered shaft, crenellated crown and a floating crystal it fires from. */
function TowerModel({ structure, reducedMotion }: { structure: LaneStructure; reducedMotion: boolean }) {
    const palette = usePalette();
    const colors = useSideColors(structure.side);
    const crystal = useRef<Group>(null);
    const phase = structure.position[0] * 0.37;
    useFrame((state, delta) => {
        if (reducedMotion || !crystal.current) return;
        crystal.current.rotation.y += delta * 0.9;
        crystal.current.position.y = TOWER_EYE + Math.sin(state.clock.elapsedTime * 1.6 + phase) * 0.25;
    });
    return (
        <group>
            <group rotation={[0, structure.facing + Math.PI / 4, 0]}>
                <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[2.1, 2.5, 1, 4]} />
                    <meshStandardMaterial color={palette.stone} flatShading />
                </mesh>
            </group>
            <mesh position={[0, 3.4, 0]} castShadow>
                <cylinderGeometry args={[1.05, 1.55, 4.8, 6]} />
                <meshStandardMaterial color={palette.white} flatShading />
            </mesh>
            <mesh position={[0, 2.6, 0]} castShadow>
                <cylinderGeometry args={[1.42, 1.5, 0.6, 6]} />
                <meshStandardMaterial color={colors.main} flatShading />
            </mesh>
            <mesh position={[0, 6.05, 0]} castShadow>
                <cylinderGeometry args={[1.8, 1.2, 0.7, 6]} />
                <meshStandardMaterial color={colors.dark} flatShading />
            </mesh>
            {Array.from({ length: 6 }, (_, i) => {
                const a = (i / 6) * Math.PI * 2;
                return (
                    <mesh key={i} position={[Math.cos(a) * 1.55, 6.75, Math.sin(a) * 1.55]} rotation={[0, -a, 0]} castShadow>
                        <boxGeometry args={[0.5, 0.75, 0.7]} />
                        <meshStandardMaterial color={colors.main} flatShading />
                    </mesh>
                );
            })}
            {/* Cradle prongs holding the crystal */}
            {[0, 1, 2].map((i) => {
                const a = (i / 3) * Math.PI * 2;
                return (
                    <mesh key={i} position={[Math.cos(a) * 0.7, 7.3, Math.sin(a) * 0.7]} rotation={[Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45]} castShadow>
                        <coneGeometry args={[0.16, 1.4, 4]} />
                        <meshStandardMaterial color={palette.white} flatShading />
                    </mesh>
                );
            })}
            <group ref={crystal} position={[0, TOWER_EYE, 0]}>
                <mesh castShadow>
                    <octahedronGeometry args={[0.75, 0]} />
                    <meshStandardMaterial color={colors.light} emissive={colors.main} emissiveIntensity={0.9} flatShading />
                </mesh>
            </group>
            <pointLight position={[0, TOWER_EYE, 0]} color={colors.light} intensity={8} distance={7} decay={2} />
            <HealthBar side={structure.side} health={structure.health} width={4} y={10.6} segments={4} />
        </group>
    );
}

/** A lane gate: two pylons and a lintel across the lane, with the gate's crystal floating above. */
function GateModel({ structure, reducedMotion }: { structure: LaneStructure; reducedMotion: boolean }) {
    const palette = usePalette();
    const colors = useSideColors(structure.side);
    const crystal = useRef<Group>(null);
    useFrame((state, delta) => {
        if (reducedMotion || !crystal.current) return;
        crystal.current.rotation.y -= delta * 0.7;
        crystal.current.position.y = 7 + Math.sin(state.clock.elapsedTime * 1.3 + structure.position[1]) * 0.25;
    });
    return (
        <group>
            <group rotation={[0, structure.facing, 0]}>
                {[-1, 1].map((k) => (
                    <group key={k} position={[k * 3.9, 0, 0]}>
                        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
                            <boxGeometry args={[2, 0.8, 2]} />
                            <meshStandardMaterial color={palette.stone} flatShading />
                        </mesh>
                        <mesh position={[0, 2.7, 0]} castShadow>
                            <cylinderGeometry args={[0.6, 0.85, 3.9, 4]} />
                            <meshStandardMaterial color={palette.white} flatShading />
                        </mesh>
                        <mesh position={[0, 5.05, 0]} castShadow>
                            <octahedronGeometry args={[0.6, 0]} />
                            <meshStandardMaterial color={colors.light} emissive={colors.main} emissiveIntensity={0.6} flatShading />
                        </mesh>
                    </group>
                ))}
                <mesh position={[0, 4.45, 0]} castShadow>
                    <boxGeometry args={[9.2, 0.7, 1.1]} />
                    <meshStandardMaterial color={colors.dark} flatShading />
                </mesh>
                {[0.58, -0.58].map((z) => (
                    <mesh key={z} position={[0, 4.45, z]}>
                        <boxGeometry args={[3, 0.42, 0.06]} />
                        <meshStandardMaterial color={colors.main} />
                    </mesh>
                ))}
            </group>
            <group ref={crystal} position={[0, 7, 0]}>
                <mesh castShadow scale={[1, 1.7, 1]}>
                    <octahedronGeometry args={[0.85, 0]} />
                    <meshStandardMaterial color={colors.light} emissive={colors.main} emissiveIntensity={1} flatShading />
                </mesh>
            </group>
            <pointLight position={[0, 7, 0]} color={colors.light} intensity={10} distance={8} decay={2} />
            <HealthBar side={structure.side} health={structure.health} width={3.6} y={9.6} segments={3} />
        </group>
    );
}

const TOWER_EYE = 8.3;

/** Every lane structure, on its spot. */
function LaneStructureView({ structure, reducedMotion }: { structure: LaneStructure; reducedMotion: boolean }) {
    return (
        <group position={[structure.position[0], 0, structure.position[1]]}>
            {structure.role === 'gate' ? (
                <GateModel structure={structure} reducedMotion={reducedMotion} />
            ) : (
                <group scale={structure.role === 'base-tower' ? 1.12 : 1}>
                    <TowerModel structure={structure} reducedMotion={reducedMotion} />
                </group>
            )}
        </group>
    );
}

export default function Structures({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <group>
            {LANE_STRUCTURES.map((structure) => (
                <LaneStructureView key={structure.id} structure={structure} reducedMotion={reducedMotion} />
            ))}
        </group>
    );
}
