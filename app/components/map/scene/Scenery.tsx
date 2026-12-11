'use client';

import { useLayoutEffect, useRef } from 'react';
import { Color, InstancedMesh, Object3D } from 'three';
import { usePalette } from '../theme';
import { MAP_SIZE, WALL_PATHS, distanceToWalls, isOpenGround, pathLength, sampleAlong, seededRandom, wallStones, type Vec2 } from '../world';

interface TreeSpec {
    position: Vec2;
    scale: number;
    rotation: number;
    shade: number;
}

function scatter(): { trees: TreeSpec[]; rocks: TreeSpec[]; walls: TreeSpec[] } {
    const random = seededRandom(2711);
    const trees: TreeSpec[] = [];
    const rocks: TreeSpec[] = [];
    const half = MAP_SIZE / 2;
    const crowded = (p: Vec2, gap: number) => trees.some((t) => Math.hypot(t.position[0] - p[0], t.position[1] - p[1]) < gap);

    // Wall stones: tall, chunky rocks packed shoulder to shoulder.
    const walls: TreeSpec[] = wallStones(1.25).map((position) => ({
        position,
        scale: 1.05 + random() * 0.45,
        rotation: random() * Math.PI,
        shade: random(),
    }));

    // Tree lines hugging both sides of every wall, so the walls read as thick jungle.
    for (const wall of WALL_PATHS) {
        const length = pathLength(wall);
        const count = Math.max(2, Math.round(length / 2.6));
        for (let i = 0; i <= count; i++) {
            const { point, dir } = sampleAlong(wall, i / count);
            for (const side of [-1, 1]) {
                const offset = 2.3 + random() * 0.6;
                const p: Vec2 = [point[0] - dir[1] * offset * side, point[1] + dir[0] * offset * side];
                if (!isOpenGround(p, 0.4) || crowded(p, 2.3)) continue;
                trees.push({ position: p, scale: 0.95 + random() * 0.45, rotation: random() * Math.PI, shade: random() });
            }
        }
    }

    // Loose trees elsewhere, kept off the walls so the corridors stay readable.
    for (let i = 0; i < 1600 && trees.length < 150; i++) {
        const p: Vec2 = [(random() * 2 - 1) * half, (random() * 2 - 1) * half];
        if (!isOpenGround(p, 0.6) || distanceToWalls(p) < 3.2 || crowded(p, 3.4)) continue;
        trees.push({ position: p, scale: 0.8 + random() * 0.6, rotation: random() * Math.PI, shade: random() });
    }
    for (let i = 0; i < 600 && rocks.length < 22; i++) {
        const p: Vec2 = [(random() * 2 - 1) * half, (random() * 2 - 1) * half];
        if (!isOpenGround(p, -1.5) || distanceToWalls(p) < 2 || crowded(p, 2)) continue;
        rocks.push({ position: p, scale: 0.4 + random() * 0.6, rotation: random() * Math.PI, shade: random() });
    }
    return { trees, rocks, walls };
}

const SCENERY = scatter();
const dummy = new Object3D();

/** Every tree in three instanced draw calls: trunks, lower and upper foliage. */
function Trees({ trees }: { trees: TreeSpec[] }) {
    const palette = usePalette();
    const trunks = useRef<InstancedMesh>(null);
    const lower = useRef<InstancedMesh>(null);
    const upper = useRef<InstancedMesh>(null);

    useLayoutEffect(() => {
        const leaf = new Color(palette.leaf);
        const leafDark = new Color(palette.leafDark);
        const color = new Color();
        trees.forEach((tree, i) => {
            const [x, z] = tree.position;
            const s = tree.scale;
            dummy.rotation.set(0, tree.rotation, 0);

            dummy.position.set(x, 0.6 * s, z);
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            trunks.current?.setMatrixAt(i, dummy.matrix);

            dummy.position.set(x, 2.1 * s, z);
            dummy.updateMatrix();
            lower.current?.setMatrixAt(i, dummy.matrix);

            dummy.position.set(x, 3.5 * s, z);
            dummy.scale.set(s * 0.72, s * 0.8, s * 0.72);
            dummy.updateMatrix();
            upper.current?.setMatrixAt(i, dummy.matrix);

            color.lerpColors(leaf, leafDark, tree.shade);
            lower.current?.setColorAt(i, color);
            upper.current?.setColorAt(i, color.offsetHSL(0, 0, 0.05));
        });
        for (const mesh of [trunks.current, lower.current, upper.current]) {
            if (!mesh) continue;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
        }
    }, [trees, palette]);

    return (
        <group>
            <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} castShadow>
                <cylinderGeometry args={[0.28, 0.38, 1.2, 6]} />
                <meshStandardMaterial color={palette.trunk} roughness={1} />
            </instancedMesh>
            <instancedMesh ref={lower} args={[undefined, undefined, trees.length]} castShadow>
                <coneGeometry args={[1.7, 2.6, 7]} />
                <meshStandardMaterial flatShading roughness={0.9} />
            </instancedMesh>
            <instancedMesh ref={upper} args={[undefined, undefined, trees.length]} castShadow>
                <coneGeometry args={[1.7, 2.6, 7]} />
                <meshStandardMaterial flatShading roughness={0.9} />
            </instancedMesh>
        </group>
    );
}

function Rocks({ rocks }: { rocks: TreeSpec[] }) {
    const palette = usePalette();
    const mesh = useRef<InstancedMesh>(null);
    useLayoutEffect(() => {
        rocks.forEach((rock, i) => {
            dummy.position.set(rock.position[0], 0.25 * rock.scale, rock.position[1]);
            dummy.rotation.set(rock.shade, rock.rotation, 0);
            dummy.scale.set(rock.scale * 1.3, rock.scale, rock.scale);
            dummy.updateMatrix();
            mesh.current?.setMatrixAt(i, dummy.matrix);
        });
        if (mesh.current) {
            mesh.current.instanceMatrix.needsUpdate = true;
            mesh.current.computeBoundingSphere();
        }
    }, [rocks]);

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, rocks.length]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.8, 0]} />
            <meshStandardMaterial color={palette.stone} flatShading roughness={0.9} />
        </instancedMesh>
    );
}

/** Jungle walls: chunky stones in two shades. */
function Walls({ stones }: { stones: TreeSpec[] }) {
    const palette = usePalette();
    const mesh = useRef<InstancedMesh>(null);
    useLayoutEffect(() => {
        const light = new Color(palette.stone);
        const dark = new Color(palette.stoneDark);
        const color = new Color();
        stones.forEach((stone, i) => {
            const s = stone.scale;
            dummy.position.set(stone.position[0], 0.75 * s, stone.position[1]);
            dummy.rotation.set(stone.shade * 0.6, stone.rotation, stone.shade * 0.3);
            dummy.scale.set(s, s * 1.45, s);
            dummy.updateMatrix();
            mesh.current?.setMatrixAt(i, dummy.matrix);
            mesh.current?.setColorAt(i, color.lerpColors(light, dark, stone.shade));
        });
        if (mesh.current) {
            mesh.current.instanceMatrix.needsUpdate = true;
            if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
            mesh.current.computeBoundingSphere();
        }
    }, [stones, palette]);

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, stones.length]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.95, 0]} />
            <meshStandardMaterial flatShading roughness={0.95} />
        </instancedMesh>
    );
}

export default function Scenery() {
    const { trees, rocks, walls } = SCENERY;
    return (
        <group>
            <Walls stones={walls} />
            <Trees trees={trees} />
            <Rocks rocks={rocks} />
        </group>
    );
}
