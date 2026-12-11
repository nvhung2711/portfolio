// Shared state between the 3D scene and the DOM overlays.
// React state lives in a tiny external store; per-frame values (hero position) live in
// plain mutable objects so the render loop never triggers React re-renders.

import { useSyncExternalStore } from 'react';
import { HERO_START, poiById, poisIn, regionById, type RegionId, type Vec2 } from './world';

/** How the open card was chosen: by the hero walking up to it, or from the UI. */
export type CardSource = 'hero' | 'ui';

export interface CameraFocus {
    /** Follow the hero, or hold on a fixed point. */
    follow: boolean;
    target: Vec2;
    /** Width of ground the camera should frame. */
    extent: number;
}

export interface MapState {
    activePoiId: string | null;
    cardSource: CardSource;
    activeRegion: RegionId | null;
    focus: CameraFocus;
    heroGoal: Vec2 | null;
    goalPoiId: string | null;
    /** Bumps on each ground click, so the click marker can replay. */
    clickId: number;
    /** When (performance.now, ms) the hero started channelling a recall to base, if they are. */
    recallAt: number | null;
}

export const FOLLOW_EXTENT = 36;

/** True when a side panel is showing: a structure's card, or the greeting at home base. */
export function panelOpen(s: MapState): boolean {
    return s.activePoiId !== null || s.activeRegion === 'base';
}
/** How long the recall channel takes before the hero is back at base. */
export const RECALL_MS = 3000;

const base = regionById('base');

function initialState(): MapState {
    return {
        activePoiId: null,
        cardSource: 'ui',
        activeRegion: 'base',
        focus: { follow: false, target: base.focus, extent: base.extent },
        heroGoal: null,
        goalPoiId: null,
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
        goalPoiId: null,
        cardSource: 'hero',
        activeRegion: null,
        focus: { follow: true, target: point, extent: FOLLOW_EXTENT },
        clickId: state.clickId + 1,
        recallAt: null,
    });
}

/** Click on a structure in the world: walk up to it and open its card. */
export function walkToPoi(id: string) {
    const poi = poiById(id);
    if (!poi) return;
    mapStore.set({
        heroGoal: approachPoint(poi.position),
        goalPoiId: id,
        activePoiId: id,
        cardSource: 'hero',
        activeRegion: null,
        focus: { follow: true, target: poi.position, extent: FOLLOW_EXTENT },
        recallAt: null,
    });
}

/** Lane label or nav button: fly the camera over the region and open its first card. */
export function focusRegion(id: RegionId) {
    const region = regionById(id);
    const first = poisIn(id)[0];
    mapStore.set({
        activeRegion: id,
        activePoiId: first?.id ?? null,
        cardSource: 'ui',
        focus: { follow: false, target: region.focus, extent: region.extent },
    });
}

/** Minimap click or drag: hold the camera over a point without touching the card. */
export function lookAt(point: Vec2) {
    mapStore.set({ activeRegion: null, focus: { follow: false, target: point, extent: Math.min(state.focus.extent, FOLLOW_EXTENT * 1.4) } });
}

/** Start channelling back to base; walking anywhere cancels it. */
export function recall() {
    if (state.recallAt !== null) return;
    mapStore.set({
        recallAt: performance.now(),
        heroGoal: null,
        goalPoiId: null,
        activeRegion: null,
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
        goalPoiId: null,
        activePoiId: null,
        activeRegion: 'base',
        focus: { follow: false, target: base.focus, extent: base.extent },
    });
}

/** Snap the camera back onto the hero and follow them. */
export function centerOnHero() {
    mapStore.set({ activeRegion: null, focus: { follow: true, target: [heroLive.x, heroLive.z], extent: FOLLOW_EXTENT } });
}

/** Step through cards from the UI: the camera flies over each structure. */
export function showPoi(id: string) {
    const poi = poiById(id);
    if (!poi) return;
    mapStore.set({
        activePoiId: id,
        cardSource: 'ui',
        activeRegion: poi.region,
        focus: { follow: false, target: poi.position, extent: FOLLOW_EXTENT },
    });
}

export function closeCard() {
    mapStore.set({ activePoiId: null, goalPoiId: null });
}

/** Stop just short of a structure, on the side facing home. */
function approachPoint(p: Vec2): Vec2 {
    const dx = heroLive.x - p[0];
    const dz = heroLive.z - p[1];
    const len = Math.hypot(dx, dz) || 1;
    const stop = Math.min(3.2, len);
    return [p[0] + (dx / len) * stop, p[1] + (dz / len) * stop];
}

