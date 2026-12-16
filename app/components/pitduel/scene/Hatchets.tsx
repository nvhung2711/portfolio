'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { usePalette } from '../../map/theme';
import { yawOf } from '../rules';
import { session } from '../session';

/** A small throwing hatchet: wooden haft, steel head with a bright edge. Its blade points along +x. */
export function HatchetModel({ tint }: { tint: string }) {
    const palette = usePalette();
    return (
        <group>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.07, 0.08, 1.3, 6]} />
                <meshStandardMaterial color={palette.wood} />
            </mesh>
            <mesh position={[0.52, 0, 0]} castShadow>
                <boxGeometry args={[0.28, 0.12, 0.62]} />
                <meshStandardMaterial color="#c9d1dc" metalness={0.5} roughness={0.35} flatShading />
            </mesh>
            <mesh position={[0.52, 0, 0.36]}>
                <boxGeometry args={[0.3, 0.13, 0.1]} />
                <meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={0.9} />
            </mesh>
            <mesh position={[-0.62, 0, 0]}>
                <boxGeometry args={[0.14, 0.14, 0.14]} />
                <meshStandardMaterial color={tint} />
            </mesh>
        </group>
    );
}

const POOL = 4;
const FLIGHT_HEIGHT = 1.6;

/** Hatchets in flight, drawn from a small pool: there are rarely more than two at once. */
export default function Hatchets({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const slots = useRef<(Group | null)[]>([]);
    useFrame((state) => {
        const live = session.duel.hatchets;
        slots.current.forEach((slot, i) => {
            if (!slot) return;
            const h = live[i];
            slot.visible = Boolean(h);
            if (!h) return;
            slot.position.set(h.x, FLIGHT_HEIGHT, h.z);
            // Spinning flat as it flies; with reduced motion it simply flies blade first.
            slot.rotation.y = reducedMotion ? yawOf(h.dx, h.dz) - Math.PI / 2 : state.clock.elapsedTime * -22 + h.id;
            // One model per side's colour; show the thrower's.
            slot.children[0].visible = h.owner === 'you';
            slot.children[1].visible = h.owner !== 'you';
        });
    });
    return (
        <>
            {Array.from({ length: POOL }, (_, i) => (
                <group
                    key={i}
                    visible={false}
                    scale={2.1}
                    ref={(g) => {
                        slots.current[i] = g;
                    }}
                >
                    <HatchetModel tint={palette.blueLight} />
                    <HatchetModel tint={palette.rivalLight} />
                </group>
            ))}
        </>
    );
}
