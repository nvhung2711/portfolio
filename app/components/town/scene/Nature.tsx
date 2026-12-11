'use client';

// Trees (instanced), the plaza fountain, benches and street lamps.

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh, type Mesh } from 'three';
import {
    BEACH_Z,
    BUILDINGS,
    FOUNTAIN_RADIUS,
    ISLAND,
    PATH_WIDTH,
    PLAZA,
    WHARF,
    distanceToPaths,
    footprint,
    seededRandom,
    type Vec2,
} from '../townPlan';
import { useTownPalette } from '../palette';

// Trees ---------------------------------------------------------------------------

type TreeKind = 'round' | 'pine' | 'jacaranda' | 'palm';

interface Tree {
    kind: TreeKind;
    x: number;
    z: number;
    scale: number;
    yaw: number;
    shade: number;
}

function clearOfTown([x, z]: Vec2, pad: number): boolean {
    if (distanceToPaths([x, z]) < PATH_WIDTH / 2 + pad) return false;
    if (Math.hypot(x - PLAZA.center[0], z - PLAZA.center[1]) < PLAZA.radius + pad + 0.5) return false;
    for (const b of BUILDINGS) {
        const [x0, z0, x1, z1] = footprint(b, pad + 1.6);
        if (x > x0 && x < x1 && z > z0 && z < z1) return false;
    }
    return true;
}

const TREES: Tree[] = (() => {
    const rand = seededRandom(31);
    const trees: Tree[] = [];
    const tooClose = (x: number, z: number, d: number) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < d);
    // A dense belt along the back and sides, lighter in the middle.
    for (let tries = 0; tries < 2600 && trees.length < 95; tries++) {
        const x = ISLAND.minX + 2 + rand() * (ISLAND.maxX - ISLAND.minX - 4);
        const z = ISLAND.minZ + 2 + rand() * (BEACH_Z - ISLAND.minZ - 3.5);
        const edge = Math.min(x - ISLAND.minX, ISLAND.maxX - x, z - ISLAND.minZ);
        if (edge > 9 && rand() < 0.75) continue;
        if (!clearOfTown([x, z], 1.2) || tooClose(x, z, 2.6)) continue;
        const r = rand();
        trees.push({
            kind: r < 0.12 ? 'jacaranda' : r < 0.42 ? 'pine' : 'round',
            x,
            z,
            scale: 0.8 + rand() * 0.55,
            yaw: rand() * Math.PI * 2,
            shade: rand(),
        });
    }
    // A few palms along the beach.
    for (const x of [-30, -22, -9, 11, 24, 31]) {
        const z = BEACH_Z + 2.4 + (x % 3) * 0.3;
        if (Math.abs(x - WHARF.x) < 4) continue;
        trees.push({ kind: 'palm', x, z, scale: 0.9 + ((x * 7) % 5) * 0.05, yaw: x, shade: 0.5 });
    }
    // Two jacarandas framing the plaza.
    trees.push({ kind: 'jacaranda', x: -7, z: 11, scale: 1.15, yaw: 1, shade: 0.4 });
    trees.push({ kind: 'jacaranda', x: 7, z: 11, scale: 1.1, yaw: 2, shade: 0.7 });
    return trees;
})();

const dummy = new Object3D();
const tint = new Color();

function useInstances(ref: React.RefObject<InstancedMesh | null>, items: Tree[], place: (t: Tree, o: Object3D) => void, color?: (t: Tree) => string) {
    useLayoutEffect(() => {
        const mesh = ref.current;
        if (!mesh) return;
        items.forEach((t, i) => {
            dummy.position.set(0, 0, 0);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            place(t, dummy);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            if (color) mesh.setColorAt(i, tint.set(color(t)));
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
    }, [ref, items, place, color]);
}

function Trees() {
    const palette = useTownPalette();
    const round = useMemo(() => TREES.filter((t) => t.kind === 'round' || t.kind === 'jacaranda'), []);
    const pines = useMemo(() => TREES.filter((t) => t.kind === 'pine'), []);
    const palms = useMemo(() => TREES.filter((t) => t.kind === 'palm'), []);
    const trunks = useMemo(() => TREES, []);

    const trunkRef = useRef<InstancedMesh>(null);
    const crownRef = useRef<InstancedMesh>(null);
    const crown2Ref = useRef<InstancedMesh>(null);
    const pineRef = useRef<InstancedMesh>(null);
    const pine2Ref = useRef<InstancedMesh>(null);
    const frondRef = useRef<InstancedMesh>(null);

    const trunkPlace = useMemo(
        () => (t: Tree, o: Object3D) => {
            const h = t.kind === 'palm' ? 5 : t.kind === 'pine' ? 2 : 2.4;
            o.position.set(t.x, (h * t.scale) / 2, t.z);
            o.scale.set(t.scale, h * t.scale, t.scale);
            if (t.kind === 'palm') o.rotation.set(0.12 * Math.sin(t.yaw), 0, 0.12 * Math.cos(t.yaw));
        },
        [],
    );
    const leafColor = useMemo(
        () => (t: Tree) => (t.kind === 'jacaranda' ? palette.jacaranda : t.shade < 0.33 ? palette.leafDark : t.shade < 0.7 ? palette.leaf : palette.leafLight),
        [palette],
    );
    const crownPlace = useMemo(
        () => (t: Tree, o: Object3D) => {
            o.position.set(t.x, 3.4 * t.scale, t.z);
            o.rotation.set(0, t.yaw, 0);
            o.scale.set(2 * t.scale, 1.7 * t.scale, 2 * t.scale);
        },
        [],
    );
    const crown2Place = useMemo(
        () => (t: Tree, o: Object3D) => {
            o.position.set(t.x + Math.cos(t.yaw) * 0.9 * t.scale, 4.3 * t.scale, t.z + Math.sin(t.yaw) * 0.9 * t.scale);
            o.rotation.set(t.yaw, t.yaw, 0);
            o.scale.setScalar(1.3 * t.scale);
        },
        [],
    );
    const pinePlace = useMemo(
        () => (t: Tree, o: Object3D) => {
            o.position.set(t.x, 3.2 * t.scale, t.z);
            o.rotation.set(0, t.yaw, 0);
            o.scale.set(1.9 * t.scale, 3 * t.scale, 1.9 * t.scale);
        },
        [],
    );
    const pine2Place = useMemo(
        () => (t: Tree, o: Object3D) => {
            o.position.set(t.x, 5 * t.scale, t.z);
            o.rotation.set(0, t.yaw + 0.5, 0);
            o.scale.set(1.3 * t.scale, 2.4 * t.scale, 1.3 * t.scale);
        },
        [],
    );
    // Palm crowns: six fronds each, so one instance per frond.
    const frondItems = useMemo(() => palms.flatMap((t) => Array.from({ length: 6 }, (_, i) => ({ ...t, yaw: t.yaw + (i * Math.PI) / 3 }))), [palms]);
    const frondPlace = useMemo(
        () => (t: Tree, o: Object3D) => {
            const top = 5 * t.scale;
            o.position.set(t.x + Math.cos(t.yaw) * 1.1, top - 0.1, t.z + Math.sin(t.yaw) * 1.1);
            o.rotation.set(0, -t.yaw, -0.45);
            o.scale.set(2.4 * t.scale, 0.14, 0.7 * t.scale);
        },
        [],
    );

    useInstances(trunkRef, trunks, trunkPlace);
    useInstances(crownRef, round, crownPlace, leafColor);
    useInstances(crown2Ref, round, crown2Place, leafColor);
    useInstances(pineRef, pines, pinePlace, leafColor);
    useInstances(pine2Ref, pines, pine2Place, leafColor);
    useInstances(frondRef, frondItems, frondPlace);

    return (
        <group>
            <instancedMesh ref={trunkRef} args={[undefined, undefined, trunks.length]} castShadow>
                <cylinderGeometry args={[0.18, 0.26, 1, 6]} />
                <meshStandardMaterial color={palette.trunk} roughness={1} />
            </instancedMesh>
            <instancedMesh ref={crownRef} args={[undefined, undefined, round.length]} castShadow receiveShadow>
                <icosahedronGeometry args={[1, 0]} />
                <meshStandardMaterial roughness={0.9} flatShading />
            </instancedMesh>
            <instancedMesh ref={crown2Ref} args={[undefined, undefined, round.length]} castShadow>
                <icosahedronGeometry args={[1, 0]} />
                <meshStandardMaterial roughness={0.9} flatShading />
            </instancedMesh>
            <instancedMesh ref={pineRef} args={[undefined, undefined, pines.length]} castShadow receiveShadow>
                <coneGeometry args={[1, 1, 7]} />
                <meshStandardMaterial roughness={0.9} flatShading />
            </instancedMesh>
            <instancedMesh ref={pine2Ref} args={[undefined, undefined, pines.length]} castShadow>
                <coneGeometry args={[1, 1, 7]} />
                <meshStandardMaterial roughness={0.9} flatShading />
            </instancedMesh>
            <instancedMesh ref={frondRef} args={[undefined, undefined, frondItems.length]} castShadow>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color={palette.leafDark} roughness={0.9} flatShading />
            </instancedMesh>
        </group>
    );
}

// Plaza ---------------------------------------------------------------------------

function Fountain({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    const jet = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (reducedMotion || !jet.current) return;
        jet.current.scale.y = 1 + Math.sin(clock.elapsedTime * 3) * 0.08;
    });
    const [cx, cz] = PLAZA.center;
    return (
        <group position={[cx, 0, cz]}>
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[FOUNTAIN_RADIUS, FOUNTAIN_RADIUS + 0.2, 0.7, 24]} />
                <meshStandardMaterial color={palette.stone} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.66, 0]}>
                <cylinderGeometry args={[FOUNTAIN_RADIUS - 0.3, FOUNTAIN_RADIUS - 0.3, 0.06, 24]} />
                <meshStandardMaterial color={palette.waterLight} roughness={0.2} />
            </mesh>
            <mesh position={[0, 1.2, 0]} castShadow>
                <cylinderGeometry args={[0.35, 0.5, 1.4, 10]} />
                <meshStandardMaterial color={palette.stone} />
            </mesh>
            <mesh position={[0, 1.95, 0]} castShadow>
                <cylinderGeometry args={[1.1, 0.5, 0.3, 14]} />
                <meshStandardMaterial color={palette.stone} />
            </mesh>
            <mesh ref={jet} position={[0, 2.5, 0]}>
                <coneGeometry args={[0.35, 1.3, 10]} />
                <meshStandardMaterial color={palette.foam} transparent opacity={0.75} />
            </mesh>
        </group>
    );
}

function Bench({ at, yaw }: { at: Vec2; yaw: number }) {
    const palette = useTownPalette();
    return (
        <group position={[at[0], 0, at[1]]} rotation={[0, yaw, 0]}>
            <mesh position={[0, 0.55, 0]} castShadow>
                <boxGeometry args={[2.2, 0.12, 0.6]} />
                <meshStandardMaterial color={palette.wood} />
            </mesh>
            <mesh position={[0, 0.95, -0.28]} rotation={[-0.2, 0, 0]} castShadow>
                <boxGeometry args={[2.2, 0.5, 0.1]} />
                <meshStandardMaterial color={palette.wood} />
            </mesh>
            {[-0.9, 0.9].map((x) => (
                <mesh key={x} position={[x, 0.27, 0]} castShadow>
                    <boxGeometry args={[0.12, 0.55, 0.55]} />
                    <meshStandardMaterial color={palette.ink} />
                </mesh>
            ))}
        </group>
    );
}

function Lamp({ at }: { at: Vec2 }) {
    const palette = useTownPalette();
    return (
        <group position={[at[0], 0, at[1]]}>
            <mesh position={[0, 1.6, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.1, 3.2, 6]} />
                <meshStandardMaterial color={palette.ink} />
            </mesh>
            <mesh position={[0, 3.35, 0]}>
                <sphereGeometry args={[0.3, 12, 10]} />
                <meshStandardMaterial color="#fff4d6" emissive={palette.glowColor} emissiveIntensity={palette.glow * 1.4} toneMapped={palette.glow === 0} />
            </mesh>
            <mesh position={[0, 3.62, 0]}>
                <coneGeometry args={[0.36, 0.3, 8]} />
                <meshStandardMaterial color={palette.ink} />
            </mesh>
        </group>
    );
}

const BENCHES: { at: Vec2; yaw: number }[] = [-0.4, 0.4, Math.PI - 0.4, Math.PI + 0.4].map((a) => {
    const r = PLAZA.radius - 1;
    const at: Vec2 = [PLAZA.center[0] + Math.cos(a) * r, PLAZA.center[1] + Math.sin(a) * r];
    return { at, yaw: -a - Math.PI / 2 };
});

const LAMPS: Vec2[] = [
    ...[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map((a): Vec2 => [
        PLAZA.center[0] + Math.cos(a) * (PLAZA.radius + 0.6),
        PLAZA.center[1] + Math.sin(a) * (PLAZA.radius + 0.6),
    ]),
    [-20, 16],
    [-8, 15.6],
    [8, 15.6],
    [20, 16],
    [WHARF.x + WHARF.halfWidth - 0.3, WHARF.toZ - 1.2],
];

export default function Nature({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <>
            <Trees />
            <Fountain reducedMotion={reducedMotion} />
            {BENCHES.map((b, i) => (
                <Bench key={i} at={b.at} yaw={b.yaw} />
            ))}
            {LAMPS.map((at, i) => (
                <Lamp key={i} at={at} />
            ))}
        </>
    );
}
