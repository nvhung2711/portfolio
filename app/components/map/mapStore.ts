// Shared state between the 3D scene and the DOM overlays.
// React state lives in a tiny external store; per-frame values (hero position) live in
// plain mutable objects so the render loop never triggers React re-renders.

import { useSyncExternalStore } from 'react';
import { HERO_START, type Vec2 } from './world';

export interface CameraFocus {
    /** Follow the hero, or hold on a fixed point. */
    follow: boolean;
    target: Vec2;
    /** Width of ground the camera should frame. */
    extent: number;
}

export interface MapState {
    focus: CameraFocus;
    heroGoal: Vec2 | null;
    /** Bumps on each ground click, so the click marker can replay. */
    clickId: number;
    /** When (performance.now, ms) the hero started channelling a recall to base, if they are. */
    recallAt: number | null;
}

export const FOLLOW_EXTENT = 36;

/** The opening view, and the one after a recall: the home base with the lanes leaving it. */
const BASE_VIEW: CameraFocus = { follow: false, target: [-24, 24], extent: 50 };

/** How long the recall channel takes before the hero is back at base. */
export const RECALL_MS = 3000;

function initialState(): MapState {
    return {
        focus: BASE_VIEW,
        heroGoal: null,
        clickId: 0,
        recallAt: null,
    };
}

let state = initialState();
const listeners = new Set<() => void>();

export const heroLive = {
    x: HERO_START[0],
    z: HERO_START[1],
    moving: false,
    /** Down and waiting to respawn. */
    dead: false,
    /** A facing (yaw) to turn to once, e.g. towards a skillshot just cast. */
    face: null as number | null,
};

/** Ground footprint of the camera view (four [x, z] corners), for the minimap's view box. */
export const cameraLive: { footprint: [number, number][] } = { footprint: [] };

/** The battle clock in seconds, for the HUD's gold counter. Written by the scene every frame. */
export const battleLive = { time: 0 };

export const mapStore = {
    get: (): MapState => state,
    set(partial: Partial<MapState>) {
        state = { ...state, ...partial };
        listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    },
    reset() {
        state = initialState();
        heroLive.x = HERO_START[0];
        heroLive.z = HERO_START[1];
        heroLive.moving = false;
        heroLive.dead = false;
        heroLive.face = null;
        listeners.forEach((listener) => listener());
    },
};

const serverState = initialState();

export function useMapState<T>(selector: (s: MapState) => T): T {
    return useSyncExternalStore(
        mapStore.subscribe,
        () => selector(mapStore.get()),
        () => selector(serverState),
    );
}

// Actions ---------------------------------------------------------------------

/** Click on open ground: walk there with the camera following. */
export function walkTo(point: Vec2) {
    mapStore.set({
        heroGoal: point,
        focus: { follow: true, target: point, extent: FOLLOW_EXTENT },
        clickId: state.clickId + 1,
        recallAt: null,
    });
}

/** Minimap click or drag: hold the camera over a point. */
export function lookAt(point: Vec2) {
    mapStore.set({ focus: { follow: false, target: point, extent: Math.min(state.focus.extent, FOLLOW_EXTENT * 1.4) } });
}

/** Start channelling back to base; walking anywhere cancels it. */
export function recall() {
    if (state.recallAt !== null) return;
    mapStore.set({
        recallAt: performance.now(),
        heroGoal: null,
        focus: { follow: true, target: [heroLive.x, heroLive.z], extent: FOLLOW_EXTENT },
    });
}

/** The channel finished: back at the base, with the camera on it. */
export function finishRecall() {
    heroLive.x = HERO_START[0];
    heroLive.z = HERO_START[1];
    mapStore.set({
        recallAt: null,
        heroGoal: null,
        focus: BASE_VIEW,
    });
}

/** Snap the camera back onto the hero and follow them. */
export function centerOnHero() {
    mapStore.set({ focus: { follow: true, target: [heroLive.x, heroLive.z], extent: FOLLOW_EXTENT } });
}
