// Town state: which building is open, the welcome card, the hero's route.
// React reads it through useTown; the scene reads the mutable `hero` object every frame.

import { useSyncExternalStore } from 'react';
import { HERO_START, SECTION_BUILDINGS, doorPoint, isWalkable, routeBetween, sectionById, type SectionId, type Vec2 } from './townPlan';

export interface TownState {
    open: SectionId | null;
    hovered: SectionId | null;
    /** The building whose door the hero is standing at, for the "go in" prompt. */
    atDoor: SectionId | null;
    welcome: boolean;
    /** Bumps whenever the hero is given a new destination, so the scene can show a marker. */
    walkId: number;
    marker: Vec2 | null;
}

const initial: TownState = { open: null, hovered: null, atDoor: null, welcome: true, walkId: 0, marker: null };

let state: TownState = initial;
const listeners = new Set<() => void>();

function set(patch: Partial<TownState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
}

export const townStore = {
    get: () => state,
    set,
    subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    },
    reset() {
        state = initial;
        hero.x = HERO_START[0];
        hero.z = HERO_START[1];
        hero.yaw = 0;
        hero.moving = false;
        hero.route = [];
        listeners.forEach((listener) => listener());
    },
};

export function useTown<T>(select: (s: TownState) => T): T {
    return useSyncExternalStore(
        townStore.subscribe,
        () => select(state),
        () => select(initial),
    );
}

/** Live hero data, written by the scene every frame. */
export const hero = {
    x: HERO_START[0],
    z: HERO_START[1],
    yaw: 0,
    moving: false,
    /** Waypoints still to walk. */
    route: [] as Vec2[],
};

function walkRoute(to: Vec2, marker: Vec2 | null) {
    hero.route = routeBetween([hero.x, hero.z], to);
    set({ walkId: state.walkId + 1, marker });
}

/** Open a building's panel and send the hero to its door. */
export function openBuilding(id: SectionId) {
    walkRoute(doorPoint(sectionById(id)), null);
    set({ open: id, welcome: false });
}

export function closeBuilding() {
    set({ open: null });
}

/** Next or previous building in nav order. */
export function stepBuilding(direction: 1 | -1) {
    const index = SECTION_BUILDINGS.findIndex((b) => b.id === state.open);
    const next = SECTION_BUILDINGS[(index + direction + SECTION_BUILDINGS.length) % SECTION_BUILDINGS.length];
    openBuilding(next.id);
}

/** Walk to a spot on the ground. Spots inside buildings or off the island are ignored. */
export function walkTo(point: Vec2) {
    if (!isWalkable(point)) return;
    walkRoute(point, point);
    if (state.welcome) set({ welcome: false });
}

export function dismissWelcome() {
    set({ welcome: false });
}
