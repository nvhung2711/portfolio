'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { Fog, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { cameraLive, heroLive, mapStore, panelOpen } from '../mapStore';

// Camera looks steeply down (~63 degrees) from the bottom of the map, like the genre's default view.
const VIEW_DIR = new Vector3(0, 1, 0.5).normalize();

interface Insets {
    top: number;
    bottom: number;
    left: number;
    right: number;
}

/** Screen space (px) the camera keeps clear: header and nav, hint bar or HUD, and the card when open. */
function safeInsets(width: number, height: number, cardOpen: boolean): Insets {
    const desktop = width >= 640;
    // From lg up the HUD's ability bar sits along the bottom.
    const insets: Insets = { top: desktop ? 132 : 120, bottom: width >= 1024 ? 120 : 56, left: 20, right: 20 };
    if (cardOpen && desktop && width - 440 > 320) insets.left = 440;
    if (cardOpen && !desktop) insets.bottom = height * 0.52 + 72;
    return insets;
}

interface Framing {
    distance: number;
    /** Shift of the look-at point, so the frame sits centred in the safe area. */
    shiftX: number;
    shiftZ: number;
}

const NDC_CORNERS: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
const ray = new Vector3();

/** Where a screen-space ray (NDC) meets the ground plane, clamped to a sane distance. */
function groundHit(camera: PerspectiveCamera, x: number, y: number): [number, number] {
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    const k = ray.y < -0.05 ? -camera.position.y / ray.y : 400;
    return [camera.position.x + ray.x * k, camera.position.z + ray.z * k];
}

const probe = new PerspectiveCamera();
const corner = new Vector3();

function measure(extent: number, shiftX: number, shiftZ: number, distance: number) {
    probe.position.set(shiftX, VIEW_DIR.y * distance, shiftZ + VIEW_DIR.z * distance);
    probe.lookAt(shiftX, 0, shiftZ);
    probe.updateMatrixWorld();
    const h = extent / 2;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, z] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
        corner.set(x, 0, z).project(probe);
        minX = Math.min(minX, corner.x);
        maxX = Math.max(maxX, corner.x);
        minY = Math.min(minY, corner.y);
        maxY = Math.max(maxY, corner.y);
    }
    return { minX, maxX, minY, maxY };
}

/**
 * Closest camera distance at which a square of ground `extent` wide, seen in perspective,
 * fits inside the safe area. Framing is translation invariant, so it only depends on size.
 */
function computeFraming(extent: number, fov: number, width: number, height: number, insets: Insets): Framing {
    probe.fov = fov;
    probe.aspect = width / height;
    probe.updateProjectionMatrix();

    const yMax = 1 - (2 * insets.top) / height;
    const yMin = -1 + (2 * insets.bottom) / height;
    const xMax = 1 - (2 * insets.right) / width;
    const xMin = -1 + (2 * insets.left) / width;
    const yMid = (yMax + yMin) / 2;
    const xMid = (xMax + xMin) / 2;

    let lo = 2;
    let hi = 800;
    let best: Framing = { distance: hi, shiftX: 0, shiftZ: 0 };
    for (let i = 0; i < 26; i++) {
        const distance = (lo + hi) / 2;
        let shiftX = 0;
        let shiftZ = 0;
        let m = measure(extent, shiftX, shiftZ, distance);
        for (let k = 0; k < 4; k++) {
            shiftX += (((m.minX + m.maxX) / 2 - xMid) * extent) / Math.max(m.maxX - m.minX, 1e-3);
            shiftZ += ((yMid - (m.minY + m.maxY) / 2) * extent) / Math.max(m.maxY - m.minY, 1e-3);
            m = measure(extent, shiftX, shiftZ, distance);
        }
        const fits = m.maxY - m.minY <= yMax - yMin && m.maxX - m.minX <= xMax - xMin;
        if (fits) {
            hi = distance;
            best = { distance, shiftX, shiftZ };
        } else {
            lo = distance;
        }
    }
    return best;
}

export default function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const size = useThree((s) => s.size);
    const target = useRef<Vector3 | null>(null);
    const distance = useRef<number | null>(null);
    const cache = useRef<{ key: string; framing: Framing } | null>(null);

    useFrame((state, delta) => {
        const current = mapStore.get();
        const { focus } = current;
        // Phones show the greeting as a small card under the board, which needs no room set aside.
        const cardOpen = size.width >= 640 ? panelOpen(current) : current.activePoiId !== null;
        const key = `${focus.extent}|${size.width}|${size.height}|${camera.fov}|${cardOpen}`;
        if (cache.current?.key !== key) {
            const insets = safeInsets(size.width, size.height, cardOpen);
            cache.current = { key, framing: computeFraming(focus.extent, camera.fov, size.width, size.height, insets) };
        }
        const { framing } = cache.current;

        const goalX = (focus.follow ? heroLive.x : focus.target[0]) + framing.shiftX;
        const goalZ = (focus.follow ? heroLive.z : focus.target[1]) + framing.shiftZ;

        if (!target.current || distance.current === null || reducedMotion) {
            target.current = new Vector3(goalX, 0, goalZ);
            distance.current = framing.distance;
        } else {
            // Frame-rate independent easing towards the goal.
            const dt = Math.min(delta, 0.1);
            target.current.x = MathUtils.damp(target.current.x, goalX, 3.2, dt);
            target.current.z = MathUtils.damp(target.current.z, goalZ, 3.2, dt);
            distance.current = MathUtils.damp(distance.current, framing.distance, 2.6, dt);
        }

        camera.position.copy(target.current).addScaledVector(VIEW_DIR, distance.current);
        camera.lookAt(target.current);

        // Where the view meets the ground, for the minimap.
        camera.updateMatrixWorld();
        cameraLive.footprint = NDC_CORNERS.map(([x, y]) => groundHit(camera, x, y));

        // Haze only the far side of whatever is framed, at any zoom level.
        const fog = state.scene.fog;
        if (fog instanceof Fog) {
            fog.near = distance.current * 1.05;
            fog.far = distance.current * 2.4;
        }
    });

    return null;
}
