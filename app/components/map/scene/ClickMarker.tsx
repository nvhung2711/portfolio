'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Mesh, MeshBasicMaterial } from 'three';
import { mapStore, useMapState } from '../mapStore';
import { usePalette } from '../theme';

/** A ring that ripples out where the ground was clicked. */
export default function ClickMarker({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const ring = useRef<Mesh>(null);
    const age = useRef(Infinity);
    const clickId = useMapState((s) => s.clickId);

    useEffect(() => {
        const goal = mapStore.get().heroGoal;
        if (!clickId || !goal || !ring.current) return;
        ring.current.position.set(goal[0], 0.25, goal[1]);
        age.current = 0;
    }, [clickId]);

    useFrame((_, delta) => {
        const mesh = ring.current;
        if (!mesh) return;
        age.current += delta;
        const life = reducedMotion ? 0.01 : 0.6;
        const k = age.current / 0.6;
        mesh.visible = age.current < life;
        mesh.scale.setScalar(0.6 + k * 1.2);
        (mesh.material as MeshBasicMaterial).opacity = 1 - k;
    });

    return (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <ringGeometry args={[0.8, 1.1, 32]} />
            <meshBasicMaterial color={palette.white} transparent depthWrite={false} />
        </mesh>
    );
}
