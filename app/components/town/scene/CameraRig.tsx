'use client';

// A calm fixed-angle camera: the whole town in view, or a closer look at the open building.
// The open panel's space is reserved with a view offset, so the building sits in the free area.

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type PerspectiveCamera } from 'three';
import { buildingById } from '../townPlan';
import { townStore } from '../store';

const PITCH = 0.94;
const DIR = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
const OVERVIEW = new Vector3(0, 0, -1);

/** Desktop panel width plus its margin, in CSS px; must match TownOverlay's panel. */
export const PANEL_PX = 480 + 24;
/** Mobile bottom sheet height as a share of the viewport; must match TownOverlay. */
export const SHEET_SHARE = 0.58;
export const DESKTOP_MIN = 768;

function overviewDistance(camera: PerspectiveCamera, width: number, height: number): number {
    const aspect = width / height;
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    // Wide screens fit the whole island; tall phones fit the buildings.
    const halfW = aspect >= 1 ? 38 : 29;
    const halfH = 29;
    return Math.max(halfW / (tanV * aspect), halfH / tanV) * 1.04;
}

export default function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
    const look = useRef(new Vector3().copy(OVERVIEW));
    const dist = useRef(0);
    const offset = useRef({ x: 0, y: 0 });
    const goal = useRef(new Vector3());

    useFrame((state, rawDelta) => {
        const camera = state.camera as PerspectiveCamera;
        const size = state.size;
        const delta = Math.min(rawDelta, 0.05);
        const { open } = townStore.get();
        const desktop = size.width >= DESKTOP_MIN;
        const overview = overviewDistance(camera, size.width, size.height);

        let goalDist = overview;
        goal.current.copy(OVERVIEW);
        let goalOffset = { x: 0, y: 0 };
        if (open) {
            const b = buildingById(open);
            goal.current.set(b.position[0], 2.5, b.position[1]);
            goalDist = Math.min(overview, desktop ? 58 : 62);
            goalOffset = desktop ? { x: PANEL_PX / 2, y: 0 } : { x: 0, y: (size.height * SHEET_SHARE) / 2 };
        }

        const k = reducedMotion || dist.current === 0 ? 1 : 1 - Math.exp(-delta * 3.2);
        look.current.lerp(goal.current, k);
        dist.current += (goalDist - dist.current) * k;
        offset.current.x += (goalOffset.x - offset.current.x) * k;
        offset.current.y += (goalOffset.y - offset.current.y) * k;

        camera.position.copy(look.current).addScaledVector(DIR, dist.current);
        camera.lookAt(look.current);
        camera.near = Math.max(1, dist.current * 0.2);
        camera.far = dist.current * 6;
        if (Math.abs(offset.current.x) > 0.5 || Math.abs(offset.current.y) > 0.5) {
            camera.setViewOffset(size.width, size.height, offset.current.x, offset.current.y, size.width, size.height);
        } else if (camera.view) {
            camera.clearViewOffset();
        }
        camera.updateProjectionMatrix();
    });

    return null;
}
