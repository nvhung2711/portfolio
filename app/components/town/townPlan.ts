// The town's layout: a small harbour island with six buildings to visit and a café round a plaza.
// Each building is one section of the portfolio. World units are metres-ish; y is up,
// the camera looks from the south (+z) towards the north (-z).

export type Vec2 = [number, number];

export type BuildingId = 'home' | 'office' | 'workshop' | 'library' | 'cafe' | 'post' | 'arcade';
/** Buildings that hold a portfolio section. The café is scenery. */
export type SectionId = Exclude<BuildingId, 'cafe'>;

export interface Building {
    id: BuildingId;
    /** What the building is, shown on its sign. */
    name: string;
    /** The portfolio section inside; scenery buildings have none. */
    section?: string;
    /** One line for the sign's tooltip and the nav. */
    blurb?: string;
    /** Number key that opens it. */
    key?: string;
    position: Vec2;
    /** Yaw; the door is on the local +z face. Multiples of a quarter turn only. */
    rotation: number;
    width: number;
    depth: number;
    /** Height of the sign above the ground. */
    signHeight: number;
}

const QUARTER = Math.PI / 2;

export const BUILDINGS: Building[] = [
    {
        id: 'home',
        name: 'Home',
        section: 'Outside of work',
        blurb: 'Who I am away from the keyboard',
        key: '1',
        position: [-22, -1],
        rotation: QUARTER,
        width: 7,
        depth: 7,
        signHeight: 10.5,
    },
    {
        id: 'office',
        name: 'Office',
        section: 'Career',
        blurb: 'Where I have worked and what I shipped',
        key: '2',
        position: [-14, -14],
        rotation: 0,
        width: 8,
        depth: 7,
        signHeight: 11,
    },
    {
        id: 'workshop',
        name: 'Workshop',
        section: 'Projects',
        blurb: 'Things I have built',
        key: '3',
        position: [0, -15.5],
        rotation: 0,
        width: 11,
        depth: 8,
        signHeight: 10,
    },
    {
        id: 'library',
        name: 'Library',
        section: 'Skills',
        blurb: 'The tools I work with',
        key: '4',
        position: [14, -14],
        rotation: 0,
        width: 9,
        depth: 7,
        signHeight: 10.5,
    },
    {
        id: 'cafe',
        name: 'Café',
        position: [22, -1],
        rotation: -QUARTER,
        width: 8,
        depth: 6,
        signHeight: 7.5,
    },
    {
        id: 'post',
        name: 'Post office',
        section: 'Contact',
        blurb: 'Ways to reach me',
        key: '5',
        position: [-20, 12],
        rotation: QUARTER,
        width: 7,
        depth: 6,
        signHeight: 8,
    },
    {
        id: 'arcade',
        name: 'Arcade',
        section: 'Games',
        blurb: 'A playable extra, for fellow gamers',
        key: '6',
        position: [20, 12],
        rotation: -QUARTER,
        width: 8,
        depth: 7,
        signHeight: 8.5,
    },
];

export const buildingById = (id: BuildingId) => BUILDINGS.find((b) => b.id === id) as Building;

export interface SectionBuilding extends Building {
    id: SectionId;
    section: string;
    blurb: string;
    key: string;
}

/** The buildings you can go into, in nav order. */
export const SECTION_BUILDINGS = BUILDINGS.filter((b): b is SectionBuilding => b.section !== undefined);
export const sectionById = (id: SectionId) => SECTION_BUILDINGS.find((b) => b.id === id) as SectionBuilding;

/** A local (x, z) offset turned by a building's yaw. */
export function rotate([x, z]: Vec2, yaw: number): Vec2 {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return [x * c + z * s, -x * s + z * c];
}

/** Where the hero stands to go in: just outside the front door. */
export function doorPoint(b: Building, out = 1.8): Vec2 {
    const [dx, dz] = rotate([0, b.depth / 2 + out], b.rotation);
    return [b.position[0] + dx, b.position[1] + dz];
}

/** Axis-aligned footprint (rotations are quarter turns), as [minX, minZ, maxX, maxZ]. */
export function footprint(b: Building, pad = 0): [number, number, number, number] {
    const turned = Math.abs(Math.sin(b.rotation)) > 0.5;
    const hw = (turned ? b.depth : b.width) / 2 + pad;
    const hd = (turned ? b.width : b.depth) / 2 + pad;
    return [b.position[0] - hw, b.position[1] - hd, b.position[0] + hw, b.position[1] + hd];
}

// The island ----------------------------------------------------------------------

export const ISLAND = { minX: -38, maxX: 38, minZ: -32, maxZ: 26, radius: 7, depth: 4 };
export const ISLAND_W = ISLAND.maxX - ISLAND.minX;
export const ISLAND_D = ISLAND.maxZ - ISLAND.minZ;
/** Where the grass gives way to the beach. */
export const BEACH_Z = 18.5;
export const WATER_Y = -0.55;

export const PLAZA = { center: [0, -1] as Vec2, radius: 8.5 };
export const FOUNTAIN_RADIUS = 2.8;
/** Walkway ring round the fountain that routes use. */
export const RING_RADIUS = 5.4;

export const WHARF = { x: 0, fromZ: 23, toZ: 40, halfWidth: 1.6 };
export const FERRY: Vec2 = [5.8, 35];

export const HERO_START: Vec2 = [0, 10];

/** Paved paths as polylines, drawn into the ground and kept clear of trees. */
export const PATHS: Vec2[][] = [
    // Plaza out to each door.
    ...BUILDINGS.map((b): Vec2[] => [PLAZA.center, doorPoint(b, 0.4)]),
    // Down to the wharf.
    [PLAZA.center, [0, WHARF.fromZ]],
    // Seafront promenade.
    [
        [-31, 16.5],
        [-12, 17],
        [12, 17],
        [31, 16.5],
    ],
];
export const PATH_WIDTH = 3;

export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
    const abx = b[0] - a[0];
    const abz = b[1] - a[1];
    const len = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * abz) / len));
    return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + abz * t));
}

export function distanceToPaths(p: Vec2): number {
    let best = Infinity;
    for (const path of PATHS) {
        for (let i = 0; i < path.length - 1; i++) best = Math.min(best, distanceToSegment(p, path[i], path[i + 1]));
    }
    return best;
}

/** Deterministic random numbers, so the town looks the same on every visit. */
export function seededRandom(seed: number) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Walking -------------------------------------------------------------------------

/** Can the hero stand here? Keeps them on the island (or the wharf) and out of buildings. */
export function isWalkable([x, z]: Vec2): boolean {
    const onWharf = Math.abs(x - WHARF.x) < WHARF.halfWidth - 0.4 && z > WHARF.fromZ - 1 && z < WHARF.toZ - 0.8;
    if (onWharf) return true;
    if (x < ISLAND.minX + 1.5 || x > ISLAND.maxX - 1.5 || z < ISLAND.minZ + 1.5 || z > ISLAND.maxZ - 1.8) return false;
    if (Math.hypot(x - PLAZA.center[0], z - PLAZA.center[1]) < FOUNTAIN_RADIUS + 0.7) return false;
    for (const b of BUILDINGS) {
        const [x0, z0, x1, z1] = footprint(b, 0.6);
        if (x > x0 && x < x1 && z > z0 && z < z1) return false;
    }
    return true;
}

const ringPoint = (angle: number): Vec2 => [PLAZA.center[0] + Math.cos(angle) * RING_RADIUS, PLAZA.center[1] + Math.sin(angle) * RING_RADIUS];
const angleTo = (p: Vec2) => Math.atan2(p[1] - PLAZA.center[1], p[0] - PLAZA.center[0]);

/**
 * Waypoints from `from` to `to` that go round the fountain instead of through it:
 * onto the ring, along it the short way, then off towards the goal.
 */
export function routeBetween(from: Vec2, to: Vec2): Vec2[] {
    const direct = distanceToSegment(PLAZA.center, from, to) > FOUNTAIN_RADIUS + 1.2;
    if (direct) return [to];
    let a = angleTo(from);
    const b = angleTo(to);
    let delta = b - a;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.45));
    const points: Vec2[] = [];
    for (let i = 0; i <= steps; i++) {
        points.push(ringPoint(a));
        a += delta / steps;
    }
    points.push(to);
    return points;
}
