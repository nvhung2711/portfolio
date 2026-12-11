'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import { usePalette } from '../theme';
import type { Side } from '../world';

// All parts are transparent so renderOrder alone layers them, drawn over scenery like the genre's bars.
/** A billboarded health bar in the genre's style: dark frame, side-coloured fill, segment ticks. */
export default function HealthBar({
    side,
    health,
    width,
    y,
    segments = 0,
    live,
}: {
    side: Side;
    health: number;
    /** Read every frame instead of `health`, for bars that change (the hero's). */
    live?: () => number;
    width: number;
    y: number;
    segments?: number;
}) {
    const palette = usePalette();
    const group = useRef<Group>(null);
    const fillMesh = useRef<Mesh>(null);
    const height = Math.max(0.36, width * 0.14);
    const inner = width - 0.12;
    const fill = side === 'home' ? palette.hpHome : palette.hpRival;
    const k = Math.max(0.001, Math.min(1, health));
    useFrame(({ camera }) => {
        if (group.current) group.current.quaternion.copy(camera.quaternion);
        if (live && fillMesh.current) {
            const now = Math.max(0.001, Math.min(1, live()));
            fillMesh.current.scale.x = now;
            fillMesh.current.position.x = (-inner / 2) * (1 - now);
        }
    });
    return (
        <group ref={group} position={[0, y, 0]}>
            <mesh renderOrder={10}>
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial color={palette.ink} transparent opacity={0.9} depthWrite={false} depthTest={false} />
            </mesh>
            {/* Full-width fill, scaled from the left edge. */}
            <mesh ref={fillMesh} position={[(-inner / 2) * (1 - k), 0, 0.01]} scale={[k, 1, 1]} renderOrder={11}>
                <planeGeometry args={[inner, height - 0.1]} />
                <meshBasicMaterial color={fill} transparent depthWrite={false} depthTest={false} toneMapped={false} />
            </mesh>
            {Array.from({ length: Math.max(0, segments - 1) }, (_, i) => (
                <mesh key={i} position={[-inner / 2 + (inner * (i + 1)) / segments, 0, 0.02]} renderOrder={12}>
                    <planeGeometry args={[0.05, height - 0.1]} />
                    <meshBasicMaterial color={palette.ink} transparent opacity={0.7} depthWrite={false} depthTest={false} />
                </mesh>
            ))}
        </group>
    );
}
