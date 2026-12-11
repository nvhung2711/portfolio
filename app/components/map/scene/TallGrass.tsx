'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Color, InstancedMesh, Object3D } from 'three';
import { usePalette } from '../theme';
import { GRASS_PATCHES, seededRandom, type Vec2 } from '../world';

interface Blade {
    position: Vec2;
    height: number;
    lean: number;
    yaw: number;
    phase: number;
    shade: number;
}

function sow(): Blade[] {
    const random = seededRandom(404);
    const blades: Blade[] = [];
    for (const patch of GRASS_PATCHES) {
        const count = Math.round(patch.radius * patch.radius * 15);
        for (let i = 0; i < count; i++) {
            // Uniform over the disc, slightly denser towards the middle.
            const r = patch.radius * Math.pow(random(), 0.6);
            const a = random() * Math.PI * 2;
            blades.push({
                position: [patch.center[0] + Math.cos(a) * r, patch.center[1] + Math.sin(a) * r],
                height: 1.0 + random() * 0.7 - (r / patch.radius) * 0.35,
                lean: (random() - 0.5) * 0.5,
                yaw: random() * Math.PI * 2,
                phase: random() * Math.PI * 2,
                shade: random(),
            });
        }
    }
    return blades;
}

const BLADES = sow();
const dummy = new Object3D();

function placeBlades(mesh: InstancedMesh | null, time: number) {
    if (!mesh) return;
    BLADES.forEach((b, i) => {
        const sway = Math.sin(time * 1.8 + b.phase + b.position[0] * 0.3) * 0.12;
        dummy.position.set(b.position[0], b.height / 2, b.position[1]);
        dummy.rotation.set(b.lean + sway, b.yaw, sway * 0.5);
        dummy.scale.set(1, b.height, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
}

/** Patches of tall grass that sway in the wind; the hero turns see-through inside them. */
export default function TallGrass({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const mesh = useRef<InstancedMesh>(null);

    useLayoutEffect(() => {
        const base = new Color(palette.tallGrass);
        const color = new Color();
        BLADES.forEach((b, i) => mesh.current?.setColorAt(i, color.copy(base).offsetHSL(0, 0, (b.shade - 0.5) * 0.12)));
        if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
        placeBlades(mesh.current, 0);
        mesh.current?.computeBoundingSphere();
    }, [palette]);

    useFrame((state) => {
        if (!reducedMotion) placeBlades(mesh.current, state.clock.elapsedTime);
    });

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, BLADES.length]} castShadow frustumCulled={false}>
            <coneGeometry args={[0.3, 1, 3]} />
            <meshStandardMaterial flatShading roughness={0.9} />
        </instancedMesh>
    );
}
