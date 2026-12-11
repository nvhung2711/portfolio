'use client';

import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import type { StoryIcon } from '@/app/constants/map';
import { focusRegion, useMapState, walkToPoi } from '../mapStore';
import { themeColors } from '../palette';
import { usePalette } from '../theme';
import { LANE_STRUCTURES, PIT_RADIUS, POIS, REGIONS, poiById, type LaneStructure, type Poi, type Side } from '../world';
import HealthBar from './HealthBar';

/** Shared behaviour for anything clickable on the map: hover, selection ring, name tag. */
function Interactive({ poi, radius, height, children }: { poi: Poi; radius: number; height: number; children: ReactNode }) {
    const palette = usePalette();
    const active = useMapState((s) => s.activePoiId === poi.id);
    const [hovered, setHovered] = useState(false);

    const onClick = (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        walkToPoi(poi.id);
    };

    return (
        <group position={[poi.position[0], 0, poi.position[1]]}>
            <group
                onClick={onClick}
                onContextMenu={onClick}
                onPointerOver={(e) => {
                    e.stopPropagation();
                    setHovered(true);
                    document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                    setHovered(false);
                    document.body.style.cursor = '';
                }}
            >
                {children}
                {/* Generous invisible hit area so small objects are easy to tap. */}
                <mesh position={[0, height / 2, 0]} visible={false}>
                    <cylinderGeometry args={[radius, radius, height, 10]} />
                </mesh>
            </group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.22, 0]} visible={active || hovered}>
                <ringGeometry args={[radius - 0.35, radius, 40]} />
                <meshBasicMaterial color={active ? palette.blue : palette.white} transparent opacity={0.9} />
            </mesh>
            {(active || hovered) && (
                <Html position={[0, 0, 0]} center zIndexRange={[20, 10]} className="pointer-events-none select-none" style={{ transform: 'translateY(26px)' }}>
                    <span className="whitespace-nowrap rounded-full bg-black-500/85 px-3 py-1 text-xs font-semibold text-white shadow">
                        {poi.label}
                    </span>
                </Html>
            )}
        </group>
    );
}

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

/** What floats in a structure's crown: the content's own colour and keepsake, or a plain side crystal. */
function Emblem({ poi, colors }: { poi: Poi | null; colors: SideColors }) {
    if (poi?.kind === 'beat') {
        return (
            <group scale={0.85} position={[0, -0.6, 0]}>
                <StoryIconModel icon={poi.beat.icon} />
            </group>
        );
    }
    const accent = poi?.kind === 'tower' ? poi.experience.iconBg : poi?.kind === 'checkpoint' ? (themeColors[poi.project.theme] ?? colors.main) : colors.main;
    return (
        <mesh castShadow>
            {poi?.kind === 'checkpoint' ? <icosahedronGeometry args={[0.7, 0]} /> : <octahedronGeometry args={[0.75, 0]} />}
            <meshStandardMaterial color={poi ? accent : colors.light} emissive={poi ? accent : colors.main} emissiveIntensity={0.9} flatShading />
        </mesh>
    );
}

/** A lane tower: stone footing, tapered shaft, crenellated crown and a floating crystal it fires from. */
function TowerModel({ structure, poi, reducedMotion }: { structure: LaneStructure; poi: Poi | null; reducedMotion: boolean }) {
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
                <Emblem poi={poi} colors={colors} />
            </group>
            <pointLight position={[0, TOWER_EYE, 0]} color={colors.light} intensity={8} distance={7} decay={2} />
            <HealthBar side={structure.side} health={structure.health} width={4} y={10.6} segments={4} />
        </group>
    );
}

/** A lane gate: two pylons and a lintel across the lane, with the gate's crystal floating above. */
function GateModel({ structure, poi, reducedMotion }: { structure: LaneStructure; poi: Poi | null; reducedMotion: boolean }) {
    const palette = usePalette();
    const colors = useSideColors(structure.side);
    const crystal = useRef<Group>(null);
    useFrame((state, delta) => {
        if (reducedMotion || !crystal.current) return;
        crystal.current.rotation.y -= delta * 0.7;
        crystal.current.position.y = 7 + Math.sin(state.clock.elapsedTime * 1.3 + structure.position[1]) * 0.25;
    });
    const accent = poi?.kind === 'checkpoint' ? (themeColors[poi.project.theme] ?? colors.main) : colors.main;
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
                        <meshStandardMaterial color={accent} />
                    </mesh>
                ))}
            </group>
            <group ref={crystal} position={[0, 7, 0]}>
                {poi && poi.kind !== 'checkpoint' ? (
                    <Emblem poi={poi} colors={colors} />
                ) : (
                    <mesh castShadow scale={[1, 1.7, 1]}>
                        <octahedronGeometry args={[0.85, 0]} />
                        <meshStandardMaterial color={poi ? accent : colors.light} emissive={poi ? accent : colors.main} emissiveIntensity={1} flatShading />
                    </mesh>
                )}
            </group>
            <pointLight position={[0, 7, 0]} color={colors.light} intensity={10} distance={8} decay={2} />
            <HealthBar side={structure.side} health={structure.health} width={3.6} y={9.6} segments={3} />
        </group>
    );
}

const TOWER_EYE = 8.3;

/** Every lane structure; the ones carrying content are clickable. */
function LaneStructureView({ structure, reducedMotion }: { structure: LaneStructure; reducedMotion: boolean }) {
    const poi = poiById(structure.poiId);
    const model =
        structure.role === 'gate' ? (
            <GateModel structure={structure} poi={poi} reducedMotion={reducedMotion} />
        ) : (
            <group scale={structure.role === 'base-tower' ? 1.12 : 1}>
                <TowerModel structure={structure} poi={poi} reducedMotion={reducedMotion} />
            </group>
        );
    if (poi) {
        return (
            <Interactive poi={poi} radius={structure.role === 'gate' ? 4.6 : 2.7} height={structure.role === 'gate' ? 8 : 11}>
                {model}
            </Interactive>
        );
    }
    return <group position={[structure.position[0], 0, structure.position[1]]}>{model}</group>;
}

function StoryIconModel({ icon }: { icon: StoryIcon }) {
    const palette = usePalette();
    switch (icon) {
        case 'laptop':
            return (
                <group>
                    <mesh position={[0, 0.06, 0.35]}>
                        <boxGeometry args={[1.8, 0.12, 1.2]} />
                        <meshStandardMaterial color={palette.stone} />
                    </mesh>
                    <group position={[0, 0.1, -0.25]} rotation={[-0.25, 0, 0]}>
                        <mesh position={[0, 0.6, 0]}>
                            <boxGeometry args={[1.8, 1.2, 0.1]} />
                            <meshStandardMaterial color={palette.ink} />
                        </mesh>
                        <mesh position={[0, 0.6, 0.06]}>
                            <planeGeometry args={[1.55, 0.95]} />
                            <meshStandardMaterial color={palette.blueLight} emissive={palette.blue} emissiveIntensity={0.8} />
                        </mesh>
                    </group>
                </group>
            );
        case 'abacus':
            return (
                <group>
                    {[-1, 1].map((s) => (
                        <mesh key={s} position={[s * 0.95, 0.7, 0]}>
                            <boxGeometry args={[0.16, 1.5, 0.3]} />
                            <meshStandardMaterial color={palette.wood} />
                        </mesh>
                    ))}
                    {[0, 1].map((y) => (
                        <mesh key={y} position={[0, y * 1.35 + 0.05, 0]}>
                            <boxGeometry args={[2.06, 0.16, 0.3]} />
                            <meshStandardMaterial color={palette.wood} />
                        </mesh>
                    ))}
                    {[0, 1, 2].map((row) => (
                        <group key={row} position={[0, 0.4 + row * 0.33, 0]}>
                            <mesh rotation={[0, 0, Math.PI / 2]}>
                                <cylinderGeometry args={[0.03, 0.03, 1.8, 4]} />
                                <meshStandardMaterial color={palette.ink} />
                            </mesh>
                            {[0, 1, 2, 3].map((b) => (
                                <mesh key={b} position={[-0.6 + b * 0.27 + (row === 1 && b > 1 ? 0.5 : 0), 0, 0]}>
                                    <sphereGeometry args={[0.13, 8, 6]} />
                                    <meshStandardMaterial color={b % 2 ? palette.blue : '#f5b800'} />
                                </mesh>
                            ))}
                        </group>
                    ))}
                </group>
            );
        case 'house':
            return (
                <group>
                    <mesh position={[0, 0.5, 0]}>
                        <boxGeometry args={[1.5, 1, 1.3]} />
                        <meshStandardMaterial color={palette.white} />
                    </mesh>
                    <mesh position={[0, 1.38, 0]} rotation={[0, Math.PI / 4, 0]}>
                        <coneGeometry args={[1.3, 0.8, 4]} />
                        <meshStandardMaterial color="#ff6b6b" flatShading />
                    </mesh>
                    <mesh position={[0, 0.36, 0.66]}>
                        <boxGeometry args={[0.38, 0.7, 0.04]} />
                        <meshStandardMaterial color={palette.blueDark} />
                    </mesh>
                    <mesh position={[0.45, 1.5, -0.2]}>
                        <boxGeometry args={[0.24, 0.6, 0.24]} />
                        <meshStandardMaterial color={palette.stone} />
                    </mesh>
                </group>
            );
        case 'banners':
            // Two crossed banners in two colours: one hobby, two games.
            return (
                <group>
                    {[-1, 1].map((s) => (
                        <group key={s} rotation={[0, 0, s * 0.35]}>
                            <mesh position={[0, 0.95, 0]}>
                                <cylinderGeometry args={[0.05, 0.05, 1.9, 5]} />
                                <meshStandardMaterial color={palette.white} />
                            </mesh>
                            <mesh position={[s * 0.36, 1.45, 0]}>
                                <boxGeometry args={[0.7, 0.8, 0.05]} />
                                <meshStandardMaterial color={s < 0 ? palette.blue : '#ef4444'} />
                            </mesh>
                        </group>
                    ))}
                </group>
            );
    }
}

/** Jungle camp: a clearing ringed by one stone per skill, around a campfire. */
function Camp({ poi, reducedMotion }: { poi: Extract<Poi, { kind: 'camp' }>; reducedMotion: boolean }) {
    const palette = usePalette();
    const flame = useRef<Mesh>(null);
    useFrame((state) => {
        if (reducedMotion || !flame.current) return;
        const t = state.clock.elapsedTime * 7 + poi.position[0];
        flame.current.scale.set(1 + Math.sin(t) * 0.08, 1 + Math.sin(t * 1.3) * 0.18, 1 + Math.cos(t) * 0.08);
    });
    const count = poi.group.skills.length;
    const ring = 2.9;
    return (
        <Interactive poi={poi} radius={4.2} height={3.4}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
                <circleGeometry args={[4, 24]} />
                <meshStandardMaterial color={palette.clearing} roughness={1} />
            </mesh>
            {Array.from({ length: count }, (_, i) => {
                const a = (i / count) * Math.PI * 2 + 0.4;
                return (
                    <mesh key={i} position={[Math.cos(a) * ring, 0.45, Math.sin(a) * ring]} rotation={[0.3, a, 0.2]} castShadow>
                        <dodecahedronGeometry args={[0.55, 0]} />
                        <meshStandardMaterial color={i % 2 ? palette.white : palette.blueMist} flatShading />
                    </mesh>
                );
            })}
            {[0, 1].map((i) => (
                <mesh key={i} position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, i * Math.PI / 2 + 0.4]} castShadow>
                    <cylinderGeometry args={[0.16, 0.16, 1.6, 6]} />
                    <meshStandardMaterial color={palette.trunk} />
                </mesh>
            ))}
            <mesh ref={flame} position={[0, 0.75, 0]}>
                <coneGeometry args={[0.45, 1.1, 6]} />
                <meshStandardMaterial color={palette.flame} emissive="#ff8a00" emissiveIntensity={1.4} flatShading />
            </mesh>
            {/* Banner pole with the camp's flag */}
            <group position={[1.6, 0, -1.6]}>
                <mesh position={[0, 1.5, 0]} castShadow>
                    <cylinderGeometry args={[0.07, 0.07, 3, 5]} />
                    <meshStandardMaterial color={palette.white} />
                </mesh>
                <mesh position={[0.5, 2.6, 0]} castShadow>
                    <boxGeometry args={[1, 0.65, 0.05]} />
                    <meshStandardMaterial color={palette.blue} />
                </mesh>
            </group>
        </Interactive>
    );
}

/** Contact link: a lantern on a small floating island in the river. */
function Buoy({ poi, reducedMotion }: { poi: Extract<Poi, { kind: 'contact' }>; reducedMotion: boolean }) {
    const palette = usePalette();
    const bob = useRef<Group>(null);
    useFrame((state) => {
        if (reducedMotion || !bob.current) return;
        const t = state.clock.elapsedTime + poi.position[0];
        bob.current.position.y = Math.sin(t * 1.3) * 0.12;
        bob.current.rotation.z = Math.sin(t) * 0.04;
    });
    return (
        <Interactive poi={poi} radius={2.4} height={4.2}>
            <group ref={bob}>
                <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[2.1, 1.7, 0.5, 9]} />
                    <meshStandardMaterial color={palette.grassDeep} flatShading />
                </mesh>
                <mesh position={[0, 0.52, 0]} receiveShadow>
                    <cylinderGeometry args={[1.6, 1.6, 0.06, 9]} />
                    <meshStandardMaterial color={palette.sand} />
                </mesh>
                <mesh position={[0, 1.6, 0]} castShadow>
                    <cylinderGeometry args={[0.12, 0.16, 2.2, 6]} />
                    <meshStandardMaterial color={palette.white} />
                </mesh>
                <mesh position={[0, 2.95, 0]} castShadow>
                    <boxGeometry args={[0.75, 0.75, 0.75]} />
                    <meshStandardMaterial color="#fff6d8" emissive="#ffd36b" emissiveIntensity={1} />
                </mesh>
                <mesh position={[0, 3.6, 0]} castShadow>
                    <coneGeometry args={[0.65, 0.6, 4]} />
                    <meshStandardMaterial color={poi.link.color} flatShading />
                </mesh>
            </group>
        </Interactive>
    );
}

/** River objective pit: a sunken stone ring with a floating emblem. */
function Pit({ poi, reducedMotion }: { poi: Extract<Poi, { kind: 'objective' }>; reducedMotion: boolean }) {
    const palette = usePalette();
    const emblem = useRef<Group>(null);
    useFrame((state, delta) => {
        if (reducedMotion || !emblem.current) return;
        emblem.current.rotation.y += delta * 0.8;
        emblem.current.position.y = 2.6 + Math.sin(state.clock.elapsedTime * 1.3 + poi.position[0]) * 0.25;
    });
    const blocks = 14;
    const glow = poi.objective.icon === 'gear' ? palette.blue : palette.flame;
    return (
        <Interactive poi={poi} radius={PIT_RADIUS + 0.4} height={4.5}>
            {/* Sunken floor */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
                <circleGeometry args={[PIT_RADIUS, 28]} />
                <meshStandardMaterial color={palette.earthDark} roughness={1} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <ringGeometry args={[PIT_RADIUS * 0.45, PIT_RADIUS * 0.55, 28]} />
                <meshBasicMaterial color={glow} transparent opacity={0.55} />
            </mesh>
            {/* Ring of stone blocks */}
            {Array.from({ length: blocks }, (_, i) => {
                const a = (i / blocks) * Math.PI * 2;
                return (
                    <mesh
                        key={i}
                        position={[Math.cos(a) * PIT_RADIUS, 0.35 + (i % 2) * 0.12, Math.sin(a) * PIT_RADIUS]}
                        rotation={[0, -a, 0]}
                        castShadow
                        receiveShadow
                    >
                        <boxGeometry args={[0.7, 0.7 + (i % 3) * 0.15, 1.35]} />
                        <meshStandardMaterial color={i % 2 ? palette.stone : palette.stoneDark} flatShading />
                    </mesh>
                );
            })}
            <group ref={emblem} position={[0, 2.6, 0]}>
                {poi.objective.icon === 'gear' ? (
                    <group rotation={[Math.PI / 2.4, 0, 0]}>
                        <mesh castShadow>
                            <torusGeometry args={[0.8, 0.26, 8, 16]} />
                            <meshStandardMaterial color={palette.blueLight} emissive={palette.blue} emissiveIntensity={0.9} flatShading />
                        </mesh>
                        {Array.from({ length: 8 }, (_, i) => {
                            const a = (i / 8) * Math.PI * 2;
                            return (
                                <mesh key={i} position={[Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0]} rotation={[0, 0, a]}>
                                    <boxGeometry args={[0.36, 0.3, 0.4]} />
                                    <meshStandardMaterial color={palette.blueLight} emissive={palette.blue} emissiveIntensity={0.9} />
                                </mesh>
                            );
                        })}
                    </group>
                ) : (
                    <group>
                        <mesh scale={[1, 2, 1]} castShadow>
                            <octahedronGeometry args={[0.6, 0]} />
                            <meshStandardMaterial color="#ffe2a8" emissive={palette.flame} emissiveIntensity={1.2} flatShading />
                        </mesh>
                        {[0, 1, 2].map((i) => {
                            const a = (i / 3) * Math.PI * 2;
                            return (
                                <mesh key={i} position={[Math.cos(a) * 1.3, (i - 1) * 0.4, Math.sin(a) * 1.3]}>
                                    <octahedronGeometry args={[0.18, 0]} />
                                    <meshStandardMaterial color="#fff3d6" emissive={palette.flame} emissiveIntensity={1.4} />
                                </mesh>
                            );
                        })}
                    </group>
                )}
            </group>
            <pointLight position={[0, 2.6, 0]} color={glow} intensity={14} distance={9} decay={2} />
        </Interactive>
    );
}

/** Clickable in-world lane signs; the active area's sign hides, since the nav already marks it. Phones use the nav alone. */
function LaneLabels() {
    const activeRegion = useMapState((s) => s.activeRegion);
    return (
        <>
            {REGIONS.filter((r) => r.id !== 'overview' && r.id !== 'base' && r.id !== activeRegion).map((region) => (
                <Html key={region.id} position={[region.labelAt[0], 1.5, region.labelAt[1]]} center zIndexRange={[30, 20]}>
                    <button
                        type="button"
                        onClick={() => focusRegion(region.id)}
                        className="hidden whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 sm:inline-block text-xs font-semibold text-blue-500 shadow-md ring-1 ring-blue-500/25 transition hover:bg-blue-500 hover:text-white sm:text-sm"
                    >
                        <span className="opacity-70">{region.lane} · </span>
                        {region.title}
                    </button>
                </Html>
            ))}
        </>
    );
}

export default function Structures({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <group>
            {POIS.map((poi) => {
                switch (poi.kind) {
                    case 'tower':
                    case 'checkpoint':
                    case 'beat':
                        return null; // drawn as lane structures below
                    case 'camp':
                        return <Camp key={poi.id} poi={poi} reducedMotion={reducedMotion} />;
                    case 'contact':
                        return <Buoy key={poi.id} poi={poi} reducedMotion={reducedMotion} />;
                    case 'objective':
                        return <Pit key={poi.id} poi={poi} reducedMotion={reducedMotion} />;
                }
            })}
            {LANE_STRUCTURES.map((structure) => (
                <LaneStructureView key={structure.id} structure={structure} reducedMotion={reducedMotion} />
            ))}
            <LaneLabels />
        </group>
    );
}
