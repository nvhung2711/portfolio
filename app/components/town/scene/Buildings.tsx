'use client';

// The town's buildings, each built from boxes, prisms and cylinders. Every building is drawn in
// local space with its front door on the +z face, then placed and turned by the layout.

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { ExtrudeGeometry, Shape, type Group } from 'three';
import { BUILDINGS, type Building, type BuildingId, type SectionId } from '../townPlan';
import { useTownPalette, type TownPalette } from '../palette';
import { openBuilding, townStore, useTown } from '../store';

type V3 = [number, number, number];

// Parts ---------------------------------------------------------------------------

function Box({ size, at, color, rotation, rough = 0.85, cast = true }: { size: V3; at: V3; color: string; rotation?: V3; rough?: number; cast?: boolean }) {
    return (
        <mesh position={at} rotation={rotation} castShadow={cast} receiveShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial color={color} roughness={rough} />
        </mesh>
    );
}

/** A window on a wall facing +z (turn the parent for other faces): frame, glass, sill. */
function Window({ at, w = 1, h = 1.2, frame, palette, round = false }: { at: V3; w?: number; h?: number; frame: string; palette: TownPalette; round?: boolean }) {
    return (
        <group position={at}>
            {round ? (
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[w / 2 + 0.1, w / 2 + 0.1, 0.12, 16]} />
                    <meshStandardMaterial color={frame} />
                </mesh>
            ) : (
                <Box size={[w + 0.2, h + 0.2, 0.12]} at={[0, 0, 0]} color={frame} cast={false} />
            )}
            <mesh position={[0, 0, 0.07]} rotation={round ? [Math.PI / 2, 0, 0] : undefined}>
                {round ? <cylinderGeometry args={[w / 2, w / 2, 0.04, 16]} /> : <boxGeometry args={[w, h, 0.04]} />}
                <meshStandardMaterial color={palette.window} emissive={palette.glowColor} emissiveIntensity={palette.glow} roughness={0.2} metalness={0.1} />
            </mesh>
            {!round && <Box size={[w + 0.4, 0.12, 0.3]} at={[0, -h / 2 - 0.12, 0.1]} color={frame} cast={false} />}
        </group>
    );
}

function Door({ at, w = 1.3, h = 2.2, color, frame }: { at: V3; w?: number; h?: number; color: string; frame: string }) {
    return (
        <group position={at}>
            <Box size={[w + 0.3, h + 0.2, 0.14]} at={[0, h / 2 + 0.05, 0]} color={frame} cast={false} />
            <Box size={[w, h, 0.1]} at={[0, h / 2, 0.06]} color={color} cast={false} />
            <mesh position={[w * 0.32, h * 0.48, 0.14]}>
                <sphereGeometry args={[0.07, 8, 6]} />
                <meshStandardMaterial color="#f2c14e" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Step */}
            <Box size={[w + 0.8, 0.18, 0.7]} at={[0, 0.09, 0.4]} color="#c9c3b6" cast={false} />
        </group>
    );
}

/** A pitched roof with eaves: two slanted panels over wall-coloured gable ends. Ridge runs along z. */
function GableRoof({ span, length, rise, y, roof, wall }: { span: number; length: number; rise: number; y: number; roof: string; wall: string }) {
    const gable = useMemo(() => {
        const shape = new Shape();
        shape.moveTo(-span / 2, 0);
        shape.lineTo(span / 2, 0);
        shape.lineTo(0, rise);
        shape.closePath();
        const geometry = new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
        geometry.translate(0, 0, -length / 2);
        return geometry;
    }, [span, length, rise]);
    useEffect(() => () => gable.dispose(), [gable]);
    const slope = Math.hypot(span / 2, rise) + 0.55;
    const angle = Math.atan2(rise, span / 2);
    return (
        <group position={[0, y, 0]}>
            <mesh geometry={gable} castShadow receiveShadow>
                <meshStandardMaterial color={wall} roughness={0.9} />
            </mesh>
            {[-1, 1].map((side) => (
                <mesh
                    key={side}
                    position={[side * (span / 4 + Math.sin(angle) * 0.12 + 0.1), rise / 2 + Math.cos(angle) * 0.12 - 0.12, 0]}
                    rotation={[0, 0, -side * angle]}
                    castShadow
                    receiveShadow
                >
                    <boxGeometry args={[slope, 0.24, length + 0.8]} />
                    <meshStandardMaterial color={roof} roughness={0.8} flatShading />
                </mesh>
            ))}
            {/* Ridge cap */}
            <mesh position={[0, rise + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.16, length + 0.85, 6]} />
                <meshStandardMaterial color={roof} roughness={0.8} />
            </mesh>
        </group>
    );
}

function HipRoof({ width, depth, rise, y, color }: { width: number; depth: number; rise: number; y: number; color: string }) {
    return (
        <mesh position={[0, y + rise / 2, 0]} rotation={[0, Math.PI / 4, 0]} scale={[(width + 0.9) / Math.SQRT2, 1, (depth + 0.9) / Math.SQRT2]} castShadow receiveShadow>
            <coneGeometry args={[1, rise, 4, 1]} />
            <meshStandardMaterial color={color} roughness={0.8} flatShading />
        </mesh>
    );
}

function FlatRoof({ width, depth, y, color, lip }: { width: number; depth: number; y: number; color: string; lip: string }) {
    return (
        <group position={[0, y, 0]}>
            <Box size={[width + 0.3, 0.3, depth + 0.3]} at={[0, 0.15, 0]} color={color} />
            {/* Parapet */}
            <Box size={[width + 0.5, 0.5, 0.25]} at={[0, 0.5, depth / 2 + 0.12]} color={lip} />
            <Box size={[width + 0.5, 0.5, 0.25]} at={[0, 0.5, -depth / 2 - 0.12]} color={lip} />
            <Box size={[0.25, 0.5, depth + 0.5]} at={[width / 2 + 0.12, 0.5, 0]} color={lip} />
            <Box size={[0.25, 0.5, depth + 0.5]} at={[-width / 2 - 0.12, 0.5, 0]} color={lip} />
        </group>
    );
}

function Chimney({ at, color }: { at: V3; color: string }) {
    return (
        <group position={at}>
            <Box size={[0.9, 2, 0.9]} at={[0, 0, 0]} color={color} />
            <Box size={[1.1, 0.25, 1.1]} at={[0, 1.05, 0]} color="#6b5a52" />
        </group>
    );
}

/** Windows along the side walls (local ±x faces). */
function SideWindows({ width, depth, rows, palette, frame, perRow = 2 }: { width: number; depth: number; rows: number[]; palette: TownPalette; frame: string; perRow?: number }) {
    const spots = Array.from({ length: perRow }, (_, i) => -depth / 2 + ((i + 1) * depth) / (perRow + 1));
    return (
        <>
            {[-1, 1].map((side) =>
                rows.map((y) =>
                    spots.map((z) => (
                        <group key={`${side}${y}${z}`} position={[side * (width / 2), y, z]} rotation={[0, (side * Math.PI) / 2, 0]}>
                            <Window at={[0, 0, 0.02]} w={0.9} h={1.1} frame={frame} palette={palette} />
                        </group>
                    )),
                ),
            )}
        </>
    );
}

// Buildings -----------------------------------------------------------------------

function Home({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#a9c9ec';
    const trim = palette.white;
    const h = 5.2;
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            <Box size={[b.width + 0.2, 0.25, b.depth + 0.2]} at={[0, 2.6, 0]} color={trim} />
            <GableRoof span={b.width} length={b.depth} rise={2.6} y={h} roof={palette.roofRed} wall={wall} />
            <Chimney at={[-1.8, h + 2.4, -1.2]} color="#b8735a" />
            <Door at={[1.6, 0, b.depth / 2]} color={palette.blue} frame={trim} />
            <Window at={[-1.5, 1.4, b.depth / 2 + 0.02]} w={1.6} h={1.2} frame={trim} palette={palette} />
            <Window at={[-1.5, 3.9, b.depth / 2 + 0.02]} frame={trim} palette={palette} />
            <Window at={[1.6, 3.9, b.depth / 2 + 0.02]} frame={trim} palette={palette} />
            <SideWindows width={b.width} depth={b.depth} rows={[1.4, 3.9]} palette={palette} frame={trim} />
            {/* Front garden: picket fence and flower box. */}
            {Array.from({ length: 9 }, (_, i) => (
                <Box key={i} size={[0.16, 0.8, 0.12]} at={[-b.width / 2 + 0.3 + i * 0.38, 0.4, b.depth / 2 + 1.6]} color={trim} />
            ))}
            <Box size={[3.2, 0.12, 0.08]} at={[-b.width / 2 + 1.82, 0.6, b.depth / 2 + 1.6]} color={trim} />
            <Box size={[1.9, 0.35, 0.45]} at={[-1.5, 0.62, b.depth / 2 + 0.25]} color={palette.woodDark} />
            {[-0.6, 0, 0.6].map((x) => (
                <mesh key={x} position={[-1.5 + x, 0.92, b.depth / 2 + 0.25]}>
                    <sphereGeometry args={[0.22, 8, 6]} />
                    <meshStandardMaterial color={x === 0 ? '#ff8fa3' : '#ffd35c'} />
                </mesh>
            ))}
        </>
    );
}

function Office({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#ece6da';
    const trim = '#5b6f8f';
    const floors = 3;
    const fh = 2.6;
    const h = floors * fh;
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            {/* Ground floor band and floor lines. */}
            <Box size={[b.width + 0.15, fh, b.depth + 0.15]} at={[0, fh / 2, 0]} color="#d6cbb8" />
            {[1, 2].map((f) => (
                <Box key={f} size={[b.width + 0.25, 0.2, b.depth + 0.25]} at={[0, f * fh, 0]} color={trim} />
            ))}
            <FlatRoof width={b.width} depth={b.depth} y={h} color="#b9b4aa" lip={trim} />
            {/* Rooftop water tank. */}
            <mesh position={[2.2, h + 1.6, -1.5]} castShadow>
                <cylinderGeometry args={[0.8, 0.8, 1.4, 10]} />
                <meshStandardMaterial color={palette.woodDark} />
            </mesh>
            <mesh position={[2.2, h + 2.5, -1.5]} castShadow>
                <coneGeometry args={[0.9, 0.5, 10]} />
                <meshStandardMaterial color="#6b5a52" />
            </mesh>
            <Door at={[0, 0, b.depth / 2 + 0.07]} w={1.8} h={2.2} color="#2f3d57" frame={trim} />
            {/* Awning over the door. */}
            <Box size={[3, 0.15, 1.2]} at={[0, 2.55, b.depth / 2 + 0.6]} rotation={[0.25, 0, 0]} color={palette.blue} />
            {[-2.6, 2.6].map((x) => (
                <Window key={x} at={[x, 1.4, b.depth / 2 + 0.08]} w={1.6} h={1.3} frame={trim} palette={palette} />
            ))}
            {[1, 2].map((f) =>
                [-2.6, -0.85, 0.85, 2.6].map((x) => <Window key={`${f}${x}`} at={[x, f * fh + 1.35, b.depth / 2 + 0.02]} w={1.1} h={1.3} frame={trim} palette={palette} />),
            )}
            <SideWindows width={b.width} depth={b.depth} rows={[fh + 1.35, 2 * fh + 1.35]} palette={palette} frame={trim} />
        </>
    );
}

function Workshop({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#c46b4f';
    const trim = '#f1e6d2';
    const h = 4.6;
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            <Box size={[b.width + 0.2, 0.4, b.depth + 0.2]} at={[0, 0.2, 0]} color="#8d4c38" />
            <GableRoof span={b.width} length={b.depth} rise={3} y={h} roof={palette.roofSlate} wall={wall} />
            {/* Round window in the gable. */}
            <Window at={[0, h + 1.2, b.depth / 2 + 0.02]} w={1.3} frame={trim} palette={palette} round />
            {/* Big roll-up door with slats. */}
            <Box size={[4.4, 3.6, 0.16]} at={[-1.6, 1.8, b.depth / 2 + 0.02]} color={trim} cast={false} />
            {Array.from({ length: 8 }, (_, i) => (
                <Box key={i} size={[4, 0.36, 0.1]} at={[-1.6, 0.25 + i * 0.42, b.depth / 2 + 0.12]} color={i % 2 ? '#8f98a8' : '#a3abb9'} cast={false} />
            ))}
            <Door at={[2.9, 0, b.depth / 2 + 0.05]} color="#4a5568" frame={trim} />
            <Window at={[2.9, 3.4, b.depth / 2 + 0.02]} w={1.4} h={0.8} frame={trim} palette={palette} />
            <SideWindows width={b.width} depth={b.depth} rows={[2.4]} palette={palette} frame={trim} perRow={3} />
            <Chimney at={[3.2, h + 2.6, -2]} color="#8d4c38" />
            {/* Crates and a workbench outside. */}
            <Box size={[1, 1, 1]} at={[-b.width / 2 + 0.1, 0.5, b.depth / 2 + 1.4]} color={palette.wood} />
            <Box size={[0.8, 0.8, 0.8]} at={[-b.width / 2 + 0.2, 1.4, b.depth / 2 + 1.4]} rotation={[0, 0.4, 0]} color={palette.woodDark} />
            <Box size={[0.9, 0.9, 0.9]} at={[-b.width / 2 + 1.25, 0.45, b.depth / 2 + 1.7]} rotation={[0, -0.3, 0]} color={palette.wood} />
            {/* Gear emblem over the door. */}
            <group position={[-1.6, 4.05, b.depth / 2 + 0.2]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.42, 0.42, 0.12, 8]} />
                    <meshStandardMaterial color="#f2c14e" metalness={0.4} roughness={0.4} />
                </mesh>
                {Array.from({ length: 8 }, (_, i) => (
                    <Box key={i} size={[0.2, 0.24, 0.12]} at={[Math.cos((i * Math.PI) / 4) * 0.5, Math.sin((i * Math.PI) / 4) * 0.5, 0]} rotation={[0, 0, (i * Math.PI) / 4]} color="#f2c14e" cast={false} />
                ))}
            </group>
        </>
    );
}

function Library({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#f1e8d2';
    const trim = '#c9b994';
    const h = 5.8;
    return (
        <>
            {/* Plinth and steps. */}
            <Box size={[b.width + 0.6, 0.6, b.depth + 0.6]} at={[0, 0.3, 0]} color={trim} />
            {[0, 1, 2].map((i) => (
                <Box key={i} size={[5 - i * 0.6, 0.2, 0.5]} at={[0, 0.1 + i * 0.2, b.depth / 2 + 1.7 - i * 0.45]} color="#ddd3bd" />
            ))}
            <Box size={[b.width, h, b.depth - 1.8]} at={[0, h / 2 + 0.6, -0.9]} color={wall} />
            {/* Portico: columns and a pediment. */}
            {[-3.2, -1.1, 1.1, 3.2].map((x) => (
                <mesh key={x} position={[x, 0.6 + 2.6, b.depth / 2 - 0.5]} castShadow>
                    <cylinderGeometry args={[0.32, 0.36, 5.2, 12]} />
                    <meshStandardMaterial color={palette.white} roughness={0.6} />
                </mesh>
            ))}
            <Box size={[b.width + 0.3, 0.5, b.depth + 0.3]} at={[0, h + 0.85, 0]} color={trim} />
            <GableRoof span={b.width + 0.3} length={b.depth + 0.3} rise={1.8} y={h + 1.1} roof={palette.roofGreen} wall={wall} />
            <Door at={[0, 0.6, b.depth / 2 - 1.8 + 0.05]} w={1.6} h={2.8} color="#7a4b32" frame={trim} />
            {[-2.6, 2.6].map((x) => (
                <Window key={x} at={[x, 2.4, b.depth / 2 - 1.8 + 0.02]} w={1} h={2.2} frame={trim} palette={palette} />
            ))}
            <Window at={[0, 5, b.depth / 2 - 1.8 + 0.02]} w={1.2} frame={trim} palette={palette} round />
            <SideWindows width={b.width} depth={b.depth - 1.8} rows={[2.6]} palette={palette} frame={trim} />
        </>
    );
}

function Cafe({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#f3d38c';
    const trim = '#7a4b32';
    const h = 3.6;
    const stripes = 8;
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            <FlatRoof width={b.width} depth={b.depth} y={h} color="#cfb27a" lip={trim} />
            {/* Rooftop planters. */}
            {[-2.6, 0, 2.6].map((x) => (
                <group key={x} position={[x, h + 0.6, -1.8]}>
                    <Box size={[1.4, 0.5, 0.8]} at={[0, 0, 0]} color={palette.woodDark} />
                    <mesh position={[0, 0.55, 0]} castShadow>
                        <icosahedronGeometry args={[0.6, 0]} />
                        <meshStandardMaterial color={palette.leaf} flatShading />
                    </mesh>
                </group>
            ))}
            {/* Shopfront glass and door. */}
            <Window at={[-2, 1.5, b.depth / 2 + 0.02]} w={2.6} h={1.8} frame={trim} palette={palette} />
            <Door at={[1.9, 0, b.depth / 2 + 0.05]} color="#3e8f74" frame={trim} />
            {/* Striped awning. */}
            {Array.from({ length: stripes }, (_, i) => (
                <Box
                    key={i}
                    size={[b.width / stripes, 0.1, 1.8]}
                    at={[-b.width / 2 + (i + 0.5) * (b.width / stripes), 2.95, b.depth / 2 + 0.85]}
                    rotation={[0.38, 0, 0]}
                    color={i % 2 ? palette.white : '#3e8f74'}
                />
            ))}
            <SideWindows width={b.width} depth={b.depth} rows={[1.8]} palette={palette} frame={trim} />
            {/* Chalkboard. */}
            <group position={[3.6, 0, b.depth / 2 + 1.5]} rotation={[0, -0.3, 0]}>
                <Box size={[0.8, 1.1, 0.08]} at={[0, 0.65, 0.12]} rotation={[-0.2, 0, 0]} color="#2d3436" />
                <Box size={[0.8, 1.1, 0.08]} at={[0, 0.65, -0.12]} rotation={[0.2, 0, 0]} color="#2d3436" />
            </group>
            {/* Outdoor tables with umbrellas. */}
            {[-2.4, 0.4].map((x) => (
                <group key={x} position={[x, 0, b.depth / 2 + 3.2]}>
                    <mesh position={[0, 0.5, 0]} castShadow>
                        <cylinderGeometry args={[0.6, 0.6, 0.08, 12]} />
                        <meshStandardMaterial color={palette.white} />
                    </mesh>
                    <mesh position={[0, 1.2, 0]}>
                        <cylinderGeometry args={[0.05, 0.05, 2.4, 6]} />
                        <meshStandardMaterial color={trim} />
                    </mesh>
                    <mesh position={[0, 2.35, 0]} castShadow>
                        <coneGeometry args={[1.3, 0.6, 8]} />
                        <meshStandardMaterial color={x < 0 ? '#e66b5b' : '#3e8f74'} flatShading />
                    </mesh>
                    {[-1, 1].map((side) => (
                        <Box key={side} size={[0.45, 0.45, 0.45]} at={[side * 0.95, 0.22, 0]} color={palette.wood} />
                    ))}
                </group>
            ))}
        </>
    );
}

function PostOffice({ b, palette }: { b: Building; palette: TownPalette }) {
    const wall = '#dc8f63';
    const trim = '#f6ead8';
    const h = 3.8;
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            <Box size={[b.width + 0.2, 0.3, b.depth + 0.2]} at={[0, h - 0.15, 0]} color={trim} />
            <HipRoof width={b.width} depth={b.depth} rise={2.4} y={h} color={palette.roofSlate} />
            <Door at={[0, 0, b.depth / 2 + 0.05]} w={1.6} color="#b23a3a" frame={trim} />
            {[-2.3, 2.3].map((x) => (
                <Window key={x} at={[x, 1.8, b.depth / 2 + 0.02]} w={1.2} h={1.5} frame={trim} palette={palette} />
            ))}
            <SideWindows width={b.width} depth={b.depth} rows={[1.8]} palette={palette} frame={trim} />
            {/* Envelope emblem over the door. */}
            <group position={[0, 3.05, b.depth / 2 + 0.12]}>
                <Box size={[1.4, 0.9, 0.08]} at={[0, 0, 0]} color={palette.white} cast={false} />
                {[-1, 1].map((side) => (
                    <Box key={side} size={[0.85, 0.08, 0.04]} at={[side * 0.33, 0.17, 0.06]} rotation={[0, 0, side * 0.55]} color="#b23a3a" cast={false} />
                ))}
            </group>
            {/* Post box. */}
            <group position={[2.9, 0, b.depth / 2 + 1.6]}>
                <mesh position={[0, 0.75, 0]} castShadow>
                    <cylinderGeometry args={[0.38, 0.42, 1.5, 12]} />
                    <meshStandardMaterial color="#d63a3a" />
                </mesh>
                <mesh position={[0, 1.55, 0]} castShadow>
                    <sphereGeometry args={[0.38, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    <meshStandardMaterial color="#d63a3a" />
                </mesh>
                <Box size={[0.4, 0.06, 0.05]} at={[0, 1.15, 0.4]} color="#1d2235" cast={false} />
            </group>
            {/* Flag pole. */}
            <group position={[-3, 0, b.depth / 2 + 1.4]}>
                <mesh position={[0, 2.6, 0]} castShadow>
                    <cylinderGeometry args={[0.06, 0.08, 5.2, 6]} />
                    <meshStandardMaterial color={palette.white} />
                </mesh>
                <Box size={[1.3, 0.8, 0.04]} at={[0.68, 4.75, 0]} color={palette.blue} />
            </group>
        </>
    );
}

function Arcade({ b, palette, reducedMotion }: { b: Building; palette: TownPalette; reducedMotion: boolean }) {
    const wall = '#3d3168';
    const neonPink = '#ff5fa2';
    const neonCyan = '#4fe3ff';
    const h = 4.4;
    const neon = Math.max(1.4, palette.glow * 1.4);
    const stick = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (reducedMotion || !stick.current) return;
        stick.current.rotation.z = Math.sin(clock.elapsedTime * 1.6) * 0.3;
        stick.current.rotation.x = Math.cos(clock.elapsedTime * 1.1) * 0.2;
    });
    const strip = (size: V3, at: V3, color: string) => (
        <mesh key={at.join()} position={at}>
            <boxGeometry args={size} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={neon} toneMapped={false} />
        </mesh>
    );
    return (
        <>
            <Box size={[b.width, h, b.depth]} at={[0, h / 2, 0]} color={wall} />
            <FlatRoof width={b.width} depth={b.depth} y={h} color="#2b2350" lip="#2b2350" />
            {strip([b.width + 0.6, 0.14, 0.1], [0, h + 0.85, b.depth / 2 + 0.3], neonPink)}
            {strip([b.width + 0.2, 0.1, 0.1], [0, 0.4, b.depth / 2 + 0.08], neonCyan)}
            {[-1, 1].map((side) => strip([0.1, h - 0.2, 0.1], [side * (b.width / 2 + 0.05), h / 2, b.depth / 2 + 0.05], neonCyan))}
            {/* Glass front with a glow, and the door. */}
            <Window at={[-2, 1.7, b.depth / 2 + 0.02]} w={2.6} h={2} frame="#2b2350" palette={{ ...palette, glow: Math.max(0.6, palette.glow), glowColor: '#9b7bff', window: '#7c5cff' }} />
            <Door at={[2, 0, b.depth / 2 + 0.05]} w={1.5} color="#1b1535" frame="#2b2350" />
            {/* A giant joystick on the roof: the arcade's sign. */}
            <group position={[0, h + 0.6, -0.6]}>
                <Box size={[2.6, 0.7, 2]} at={[0, 0.35, 0]} color="#1b1535" />
                {[-0.7, 0.7].map((x, i) => (
                    <mesh key={x} position={[x + 0.4, 0.75, 0.55]}>
                        <cylinderGeometry args={[0.22, 0.22, 0.14, 12]} />
                        <meshStandardMaterial color={i ? neonCyan : neonPink} emissive={i ? neonCyan : neonPink} emissiveIntensity={neon * 0.7} toneMapped={false} />
                    </mesh>
                ))}
                <group ref={stick} position={[-0.6, 0.7, 0]}>
                    <mesh position={[0, 0.8, 0]} castShadow>
                        <cylinderGeometry args={[0.1, 0.1, 1.6, 8]} />
                        <meshStandardMaterial color="#d7d5cf" metalness={0.5} roughness={0.3} />
                    </mesh>
                    <mesh position={[0, 1.7, 0]} castShadow>
                        <sphereGeometry args={[0.42, 16, 12]} />
                        <meshStandardMaterial color={neonPink} emissive={neonPink} emissiveIntensity={neon * 0.45} roughness={0.3} />
                    </mesh>
                </group>
            </group>
        </>
    );
}

// Placement and interaction ---------------------------------------------------------

function Placed({ b, children, reducedMotion }: { b: Building; children: ReactNode; reducedMotion: boolean }) {
    // Scenery (the café) is just part of the town: no hover, nothing to open.
    const id = b.section ? (b.id as SectionId) : null;
    const group = useRef<Group>(null);
    const hovered = useTown((s) => id !== null && s.hovered === id);
    const open = useTown((s) => id !== null && s.open === id);
    useFrame((_, delta) => {
        if (!group.current) return;
        const target = hovered || open ? 1.035 : 1;
        const current = group.current.scale.x;
        const next = reducedMotion ? target : current + (target - current) * Math.min(1, delta * 10);
        group.current.scale.setScalar(next);
    });

    const enter = (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (!id) return;
        townStore.set({ hovered: id });
        document.body.style.cursor = 'pointer';
    };
    const leave = () => {
        if (!id) return;
        if (townStore.get().hovered === id) townStore.set({ hovered: null });
        document.body.style.cursor = '';
    };
    const click = (e: ThreeEvent<MouseEvent>) => {
        // Stop here either way, so a click on the café never walks the hero into it.
        e.stopPropagation();
        if (id) openBuilding(id);
    };

    return (
        <group position={[b.position[0], 0, b.position[1]]} rotation={[0, b.rotation, 0]}>
            <group ref={group} onPointerOver={enter} onPointerOut={leave} onClick={click} onContextMenu={click}>
                {children}
            </group>
        </group>
    );
}

const VIEWS: Record<BuildingId, (props: { b: Building; palette: TownPalette; reducedMotion: boolean }) => ReactNode> = {
    home: Home,
    office: Office,
    workshop: Workshop,
    library: Library,
    cafe: Cafe,
    post: PostOffice,
    arcade: Arcade,
};

export default function Buildings({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    return (
        <>
            {BUILDINGS.map((b) => {
                const View = VIEWS[b.id];
                return (
                    <Placed key={b.id} b={b} reducedMotion={reducedMotion}>
                        <View b={b} palette={palette} reducedMotion={reducedMotion} />
                    </Placed>
                );
            })}
        </>
    );
}
