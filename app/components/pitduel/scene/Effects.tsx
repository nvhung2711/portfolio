'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Mesh, MeshBasicMaterial } from 'three';
import { usePalette } from '../../map/theme';
import type { Point } from '../rules';
import { onDuel } from '../session';

interface Burst {
    x: number;
    z: number;
    color: string;
    born: number;
    /** Seconds it lasts, and how wide it grows. */
    life: number;
    size: number;
}

/** The player's last move order, so the scene can mark it. Written by the input handler. */
export const moveMarker = { x: 0, z: 0, at: -Infinity };

export function markMove(p: Point) {
    moveMarker.x = p.x;
    moveMarker.z = p.z;
    moveMarker.at = performance.now() / 1000;
}

const POOL = 8;
const MARKER_SECONDS = 0.45;

/** Short-lived rings for hits and blinks, and a marker where the player last asked to walk. */
export default function Effects({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const bursts = useRef<Burst[]>([]);
    const rings = useRef<(Mesh | null)[]>([]);
    const marker = useRef<Mesh>(null);
    const colors = useRef(palette);

    useEffect(() => {
        colors.current = palette;
    }, [palette]);

    useEffect(
        () =>
            onDuel((event) => {
                const now = performance.now() / 1000;
                const p = colors.current;
                const add = (b: Omit<Burst, 'born'>) => {
                    bursts.current.push({ ...b, born: now });
                    if (bursts.current.length > POOL) bursts.current.shift();
                };
                if (event.type === 'hit') {
                    add({ x: event.x, z: event.z, color: event.who === 'you' ? p.blueLight : p.rivalLight, life: 0.5, size: 3.2 });
                    add({ x: event.x, z: event.z, color: '#ffffff', life: 0.25, size: 2 });
                }
                if (event.type === 'blink') {
                    const color = event.who === 'you' ? p.blueLight : p.rivalLight;
                    add({ ...event.from, color, life: 0.4, size: 2.4 });
                    add({ ...event.to, color, life: 0.4, size: 2.4 });
                }
            }),
        [],
    );

    useFrame(() => {
        const now = performance.now() / 1000;
        rings.current.forEach((ring, i) => {
            if (!ring) return;
            const b = bursts.current[i];
            const k = b ? (now - b.born) / b.life : 1;
            ring.visible = k < 1;
            if (!b || k >= 1) return;
            ring.position.set(b.x, 0.12, b.z);
            ring.scale.setScalar(reducedMotion ? b.size * 0.8 : 0.4 + b.size * k);
            const material = ring.material as MeshBasicMaterial;
            material.color.set(b.color);
            material.opacity = 0.9 * (1 - k);
        });
        if (marker.current) {
            const k = (now - moveMarker.at) / MARKER_SECONDS;
            marker.current.visible = k < 1;
            if (k < 1) {
                marker.current.position.set(moveMarker.x, 0.11, moveMarker.z);
                marker.current.scale.setScalar(reducedMotion ? 1 : 1.3 - k * 0.6);
                (marker.current.material as MeshBasicMaterial).opacity = 0.9 * (1 - k);
            }
        }
    });

    return (
        <>
            {Array.from({ length: POOL }, (_, i) => (
                <mesh
                    key={i}
                    rotation={[-Math.PI / 2, 0, 0]}
                    visible={false}
                    ref={(m) => {
                        rings.current[i] = m;
                    }}
                >
                    <ringGeometry args={[0.8, 1, 32]} />
                    <meshBasicMaterial transparent depthWrite={false} toneMapped={false} />
                </mesh>
            ))}
            <mesh ref={marker} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
                <ringGeometry args={[0.55, 0.75, 4]} />
                <meshBasicMaterial color={palette.white} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </>
    );
}
