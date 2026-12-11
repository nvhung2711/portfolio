'use client';

// The audience: rows of fans round the front of the stage, bouncing on the beat, many with
// glowing pink lightsticks. Every part is an instanced mesh, so a hundred fans cost a few draw calls.

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { CROWD_RADIUS, STAGE_RADIUS, seededRandom } from '../townPlan';
import { BEAT, BLACK, PINK } from './concert';

interface Fan {
    x: number;
    z: number;
    yaw: number;
    scale: number;
    shirt: string;
    hair: string;
    stick: boolean;
    phase: number;
}

const SHIRTS = [BLACK, PINK, BLACK, '#ffffff', '#f7a8c8', '#2f3b57', BLACK, '#c2c7d0'];
const HAIRS = ['#1b1418', '#1b1418', '#3a2418', '#5b3626', '#d9b77c', '#7c1f3d'];
const SKIN = '#e9c09b';

/** Rows of fans in arcs round the front of the stage, leaving the back (north) clear. */
function makeFans(): Fan[] {
    const random = seededRandom(23);
    const fans: Fan[] = [];
    const inner = STAGE_RADIUS + 0.7;
    const rows = [inner, inner + 0.75, inner + 1.5, CROWD_RADIUS - 0.3].filter((r) => r <= CROWD_RADIUS - 0.2);
    rows.forEach((r, row) => {
        // From just behind the east side, round the front, to just behind the west side.
        // Angles follow atan2(z, x), so +z (towards the camera) is +90 degrees.
        const from = -0.45;
        const to = Math.PI + 0.45;
        const count = Math.floor(((to - from) * r) / 0.72);
        for (let i = 0; i < count; i++) {
            const a = from + ((i + (row % 2) * 0.5 + (random() - 0.5) * 0.35) / count) * (to - from);
            const rr = r + (random() - 0.5) * 0.25;
            const x = Math.cos(a) * rr;
            const z = Math.sin(a) * rr;
            fans.push({
                x,
                z,
                // Face the stage, with a little wobble.
                yaw: Math.atan2(-x, -z) + (random() - 0.5) * 0.4,
                scale: 0.5 + random() * 0.1,
                shirt: SHIRTS[Math.floor(random() * SHIRTS.length)],
                hair: HAIRS[Math.floor(random() * HAIRS.length)],
                stick: random() < 0.65,
                phase: random() * Math.PI * 2,
            });
        }
    });
    return fans;
}

/** Seeded, so the crowd is the same on every visit. */
const FANS = makeFans();

// Scratch objects: one fan's skeleton, posed for each instance in turn.
const root = new Object3D();
const body = new Object3D();
const head = new Object3D();
const hair = new Object3D();
const hand = new Object3D();
const stick = new Object3D();
const glow = new Object3D();
body.position.set(0, 0.62, 0);
head.position.set(0, 1.32, 0);
hair.position.set(0, 1.36, -0.02);
hair.scale.set(1.06, 0.9, 1.06);
hand.position.set(0.26, 1.15, 0.12);
stick.position.set(0, 0.28, 0);
glow.position.set(0, 0.58, 0);
root.add(body, head, hair, hand);
hand.add(stick, glow);
const hidden = new Object3D();
hidden.scale.setScalar(0);
hidden.updateMatrix();
const tint = new Color();

type Meshes = Record<'body' | 'head' | 'hair' | 'stick' | 'glow', InstancedMesh | null>;

function pose(meshes: Meshes, fans: Fan[], t: number | null) {
    fans.forEach((f, i) => {
        const beat = t === null ? 0 : (t / BEAT) * Math.PI + f.phase * 0.15;
        const bounce = t === null ? 0 : Math.abs(Math.sin(beat)) * 0.14;
        root.position.set(f.x, bounce, f.z);
        root.rotation.set(0, f.yaw, 0);
        root.scale.setScalar(f.scale);
        // Lightsticks wave side to side, two beats per sweep.
        hand.rotation.set(0.2, 0, t === null ? -0.25 : Math.sin(beat / 2) * 0.55);
        root.updateMatrixWorld(true);
        meshes.body?.setMatrixAt(i, body.matrixWorld);
        meshes.head?.setMatrixAt(i, head.matrixWorld);
        meshes.hair?.setMatrixAt(i, hair.matrixWorld);
        meshes.stick?.setMatrixAt(i, f.stick ? stick.matrixWorld : hidden.matrix);
        meshes.glow?.setMatrixAt(i, f.stick ? glow.matrixWorld : hidden.matrix);
    });
    for (const mesh of Object.values(meshes)) if (mesh) mesh.instanceMatrix.needsUpdate = true;
}

export default function Crowd({ reducedMotion }: { reducedMotion: boolean }) {
    const meshes = useRef<Meshes>({ body: null, head: null, hair: null, stick: null, glow: null });

    useLayoutEffect(() => {
        const all = meshes.current;
        FANS.forEach((f, i) => {
            all.body?.setColorAt(i, tint.set(f.shirt));
            all.hair?.setColorAt(i, tint.set(f.hair));
        });
        for (const mesh of [all.body, all.hair]) if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
        pose(all, FANS, null);
        for (const mesh of Object.values(all)) mesh?.computeBoundingSphere();
    }, []);

    useFrame(({ clock }) => {
        if (reducedMotion) return;
        pose(meshes.current, FANS, clock.elapsedTime);
    });

    const n = FANS.length;
    return (
        <group>
            <instancedMesh ref={(m) => {
                    meshes.current.body = m;
                }} args={[undefined, undefined, n]} castShadow>
                <capsuleGeometry args={[0.26, 0.7, 4, 8]} />
                <meshStandardMaterial color="#ffffff" roughness={0.75} />
            </instancedMesh>
            <instancedMesh ref={(m) => {
                    meshes.current.head = m;
                }} args={[undefined, undefined, n]} castShadow>
                <sphereGeometry args={[0.24, 12, 10]} />
                <meshStandardMaterial color={SKIN} roughness={0.75} />
            </instancedMesh>
            <instancedMesh ref={(m) => {
                    meshes.current.hair = m;
                }} args={[undefined, undefined, n]}>
                <sphereGeometry args={[0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#ffffff" roughness={0.6} />
            </instancedMesh>
            <instancedMesh ref={(m) => {
                    meshes.current.stick = m;
                }} args={[undefined, undefined, n]}>
                <cylinderGeometry args={[0.035, 0.035, 0.56, 6]} />
                <meshStandardMaterial color="#2a2630" />
            </instancedMesh>
            <instancedMesh ref={(m) => {
                    meshes.current.glow = m;
                }} args={[undefined, undefined, n]}>
                <sphereGeometry args={[0.12, 10, 8]} />
                {/* Unlit, so lightsticks glow by day and at night alike. */}
                <meshBasicMaterial color={PINK} toneMapped={false} />
            </instancedMesh>
        </group>
    );
}
