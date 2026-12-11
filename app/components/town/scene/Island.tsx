'use client';

// The island block, the harbour water round it, the wharf and a little ferry.

import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, ExtrudeGeometry, RepeatWrapping, SRGBColorSpace, Shape, type Group } from 'three';
import { FERRY, ISLAND, WATER_Y, WHARF } from '../townPlan';
import { useTownPalette } from '../palette';
import { walkTo } from '../store';
import { paintTown } from './groundPaint';

function islandShape(inset = 0): Shape {
    const { minX, maxX, minZ, maxZ, radius } = ISLAND;
    // Shape y is world -z (the cap is turned flat below).
    const x0 = minX + inset;
    const x1 = maxX - inset;
    const y0 = -maxZ + inset;
    const y1 = -minZ - inset;
    const r = Math.max(0.5, radius - inset);
    const shape = new Shape();
    shape.moveTo(x0 + r, y0);
    shape.lineTo(x1 - r, y0);
    shape.quadraticCurveTo(x1, y0, x1, y0 + r);
    shape.lineTo(x1, y1 - r);
    shape.quadraticCurveTo(x1, y1, x1 - r, y1);
    shape.lineTo(x0 + r, y1);
    shape.quadraticCurveTo(x0, y1, x0, y1 - r);
    shape.lineTo(x0, y0 + r);
    shape.quadraticCurveTo(x0, y0, x0 + r, y0);
    return shape;
}

function Ground() {
    const palette = useTownPalette();
    const gl = useThree((s) => s.gl);
    const texture = useMemo(() => paintTown(palette, gl.capabilities.getMaxAnisotropy()), [palette, gl]);
    useEffect(() => () => texture.dispose(), [texture]);
    const geometry = useMemo(() => new ExtrudeGeometry(islandShape(), { depth: ISLAND.depth, bevelEnabled: false, curveSegments: 10 }), []);
    useEffect(() => () => geometry.dispose(), [geometry]);

    const onGround = (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        walkTo([e.point.x, e.point.z]);
    };

    return (
        <mesh
            geometry={geometry}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -ISLAND.depth, 0]}
            receiveShadow
            onClick={onGround}
            onContextMenu={onGround}
        >
            {/* Group 0 is the caps (painted top), group 1 the sides. */}
            <meshStandardMaterial attach="material-0" map={texture} roughness={0.95} />
            <meshStandardMaterial attach="material-1" color={palette.cliff} roughness={1} flatShading />
        </mesh>
    );
}

/** A tiling pattern of soft wave strokes over the water colour. */
function useWaves(base: string, light: string) {
    const texture = useMemo(() => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = light;
        ctx.lineCap = 'round';
        const waves = [
            [30, 40, 36], [150, 22, 28], [90, 110, 44], [210, 130, 30], [20, 190, 30], [140, 220, 38],
        ];
        for (const [x, y, w] of waves) {
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + w / 2, y - 7, x + w, y);
            ctx.stroke();
        }
        const t = new CanvasTexture(canvas);
        t.colorSpace = SRGBColorSpace;
        t.wrapS = RepeatWrapping;
        t.wrapT = RepeatWrapping;
        t.repeat.set(40, 40);
        return t;
    }, [base, light]);
    useEffect(() => () => texture.dispose(), [texture]);
    return texture;
}

function Water({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    const waves = useWaves(palette.water, palette.waterLight);
    useFrame(({ clock }) => {
        if (reducedMotion) return;
        waves.offset.set(clock.elapsedTime * 0.004, clock.elapsedTime * 0.002);
    });
    const foam = useRef<Group>(null);
    const foamShape = useMemo(() => {
        const outer = islandShape(-1.4);
        outer.holes.push(islandShape(-0.2));
        return outer;
    }, []);
    useFrame(({ clock }) => {
        if (reducedMotion || !foam.current) return;
        const k = 1 + Math.sin(clock.elapsedTime * 0.8) * 0.006;
        foam.current.scale.set(k, 1, k);
    });
    return (
        <>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_Y, 0]} receiveShadow>
                <planeGeometry args={[600, 600]} />
                <meshStandardMaterial map={waves} roughness={0.5} />
            </mesh>
            <group ref={foam} position={[0, WATER_Y + 0.03, 0]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <shapeGeometry args={[foamShape, 10]} />
                    <meshBasicMaterial color={palette.foam} transparent opacity={0.55} depthWrite={false} />
                </mesh>
            </group>
        </>
    );
}

function Wharf() {
    const palette = useTownPalette();
    const length = WHARF.toZ - WHARF.fromZ;
    const planks = Math.floor(length / 0.9);
    return (
        <group position={[WHARF.x, 0, WHARF.fromZ]}>
            {Array.from({ length: planks }, (_, i) => (
                <mesh key={i} position={[0, 0.05, i * 0.9 + 0.45]} castShadow receiveShadow>
                    <boxGeometry args={[WHARF.halfWidth * 2, 0.2, 0.8]} />
                    <meshStandardMaterial color={i % 3 === 0 ? palette.woodDark : palette.wood} roughness={0.9} />
                </mesh>
            ))}
            {Array.from({ length: Math.ceil(length / 4) + 1 }, (_, i) =>
                [-1, 1].map((side) => (
                    <mesh key={`${i}-${side}`} position={[side * (WHARF.halfWidth - 0.1), -0.4, Math.min(length - 0.2, i * 4 + 0.2)]} castShadow>
                        <cylinderGeometry args={[0.18, 0.2, 1.6, 6]} />
                        <meshStandardMaterial color={palette.woodDark} roughness={1} />
                    </mesh>
                )),
            )}
            {/* Rope posts at the end. */}
            {[-1, 1].map((side) => (
                <mesh key={side} position={[side * (WHARF.halfWidth - 0.25), 0.5, length - 0.4]} castShadow>
                    <cylinderGeometry args={[0.16, 0.16, 0.8, 6]} />
                    <meshStandardMaterial color={palette.woodDark} />
                </mesh>
            ))}
        </group>
    );
}

/** A small harbour ferry: white hull, blue trim, a cabin with round windows. */
function Ferry({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    const boat = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (reducedMotion || !boat.current) return;
        const t = clock.elapsedTime;
        boat.current.position.y = WATER_Y + Math.sin(t * 1.2) * 0.08;
        boat.current.rotation.z = Math.sin(t * 0.9) * 0.025;
        boat.current.rotation.x = Math.sin(t * 0.7 + 1) * 0.02;
    });
    return (
        <group ref={boat} position={[FERRY[0], WATER_Y, FERRY[1]]} rotation={[0, 0.08, 0]}>
            {/* Hull */}
            <mesh position={[0, 0.35, 0]} castShadow>
                <boxGeometry args={[3.4, 1.1, 8]} />
                <meshStandardMaterial color={palette.white} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[3.45, 0.3, 8.05]} />
                <meshStandardMaterial color={palette.blue} />
            </mesh>
            {[-1, 1].map((end) => (
                <mesh key={end} position={[0, 0.35, end * 4.6]} rotation={[0, Math.PI / 4, 0]} castShadow>
                    <boxGeometry args={[2.4, 1.1, 2.4]} />
                    <meshStandardMaterial color={palette.white} roughness={0.6} />
                </mesh>
            ))}
            {/* Cabin */}
            <mesh position={[0, 1.55, 0]} castShadow>
                <boxGeometry args={[2.6, 1.3, 5.4]} />
                <meshStandardMaterial color="#f6f2e7" />
            </mesh>
            {[-1, 1].map((side) =>
                [-1.8, -0.6, 0.6, 1.8].map((z) => (
                    <mesh key={`${side}${z}`} position={[side * 1.31, 1.6, z]} rotation={[0, side * (Math.PI / 2), 0]}>
                        <circleGeometry args={[0.28, 12]} />
                        <meshStandardMaterial color={palette.window} emissive={palette.glowColor} emissiveIntensity={palette.glow} />
                    </mesh>
                )),
            )}
            <mesh position={[0, 2.35, 0]} castShadow>
                <boxGeometry args={[2.9, 0.18, 5.8]} />
                <meshStandardMaterial color={palette.blue} />
            </mesh>
            {/* Funnel */}
            <mesh position={[0, 2.95, -0.8]} castShadow>
                <cylinderGeometry args={[0.32, 0.38, 1.1, 10]} />
                <meshStandardMaterial color="#f2c14e" />
            </mesh>
        </group>
    );
}

export default function Island({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <>
            <Ground />
            <Water reducedMotion={reducedMotion} />
            <Wharf />
            <Ferry reducedMotion={reducedMotion} />
        </>
    );
}
