// The map's layout: where every lane, structure and region sits, derived from the
// shared content in app/constants. Pure data and maths, no React or three.js.
// Coordinates are [x, z] on the ground plane; +x is right, +z is towards the viewer.

import { experiences, projects, skills } from '@/app/constants';
import { contactLinks, objectives, storyBeats, type ContactLink, type Objective, type StoryBeat } from '@/app/constants/map';

export type Vec2 = readonly [number, number];

export type Experience = (typeof experiences)[number];
export type Project = (typeof projects)[number];
export type Skill = (typeof skills)[number];

export interface SkillGroup {
    name: string;
    skills: Skill[];
}

export const MAP_SIZE = 104;
export const BASE_CENTER: Vec2 = [-38, 38];
export const BASE_RADIUS = 9;
/** The opposing base in the far corner, where the lanes lead. Decorative. */
export const RIVAL_CENTER: Vec2 = [38, -38];
export const RIVAL_RADIUS = 8;
export const HERO_START: Vec2 = [-31, 31];
export const LANE_WIDTH = 6;
export const RIVER_WIDTH = 8;

export type LaneId = 'top' | 'mid' | 'bot';

// Top runs up the left edge then along the top; bot mirrors it across the mid lane.
export const LANE_PATHS: Record<LaneId, Vec2[]> = {
    top: [[-36, 30], [-40, -34], [-34, -40], [30, -40]],
    mid: [[-30, 30], [30, -30]],
    bot: [[-30, 36], [34, 40], [40, 34], [40, -30]],
};

// The river crosses the mid lane at the centre and ends in pools inside the lane corners.
export const RIVER_PATH: Vec2[] = [[-28, -28], [28, 28]];

export function distance(a: Vec2, b: Vec2): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function pathLength(path: Vec2[]): number {
    let total = 0;
    for (let i = 1; i < path.length; i++) total += distance(path[i - 1], path[i]);
    return total;
}

export interface PathSample {
    point: Vec2;
    dir: Vec2;
}

/** Point and unit direction at fraction t (0..1) of the path's length. */
export function sampleAlong(path: Vec2[], t: number): PathSample {
    const target = Math.min(Math.max(t, 0), 1) * pathLength(path);
    let walked = 0;
    for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        const seg = distance(a, b);
        if (walked + seg >= target || i === path.length - 1) {
            const k = seg === 0 ? 0 : Math.min((target - walked) / seg, 1);
            return {
                point: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k],
                dir: [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg],
            };
        }
        walked += seg;
    }
    return { point: path[0], dir: [1, 0] };
}

/** Shortest distance from p to the polyline. */
export function distanceToPath(p: Vec2, path: Vec2[]): number {
    let best = Infinity;
    for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1];
        const [bx, bz] = path[i];
        const dx = bx - ax;
        const dz = bz - az;
        const len2 = dx * dx + dz * dz;
        const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / len2));
        best = Math.min(best, Math.hypot(p[0] - (ax + dx * k), p[1] - (az + dz * k)));
    }
    return best;
}

/** Offset a lane sample sideways, towards the map centre. */
function besideLane({ point, dir }: PathSample, offset: number): Vec2 {
    let nx = -dir[1];
    let nz = dir[0];
    if (nx * -point[0] + nz * -point[1] < 0) {
        nx = -nx;
        nz = -nz;
    }
    return [point[0] + nx * offset, point[1] + nz * offset];
}

export type RegionId = 'base' | 'career' | 'projects' | 'about' | 'skills' | 'contact' | 'objectives' | 'overview';

interface PoiCommon {
    id: string;
    region: RegionId;
    position: Vec2;
    label: string;
}

export type Side = 'home' | 'rival';

/**
 * The genre's standard skeleton: on each side, every lane has three towers (tier 1 on the front line,
 * tier 3 nearest base) and a lane gate guarding the base, and two base towers flank the core.
 */
export interface LaneStructure {
    id: string;
    side: Side;
    lane: LaneId | null;
    role: 'tower' | 'gate' | 'base-tower';
    tier: 1 | 2 | 3 | null;
    position: Vec2;
    facing: number;
    /** Fraction of full health, for the bar over it. Rival structures are a bit battered. */
    health: number;
    /** The card this structure opens, if any. */
    poiId: string | null;
}

export function structureTitle(s: LaneStructure): string {
    const owner = s.side === 'rival' ? 'Rival ' : '';
    if (s.role === 'gate') return `${owner}lane gate`.replace(/^./, (c) => c.toUpperCase());
    if (s.role === 'base-tower') return `${owner}base tower`.replace(/^./, (c) => c.toUpperCase());
    return `${owner}tier ${s.tier} tower`.replace(/^./, (c) => c.toUpperCase());
}

export const LANE_NAMES: Record<LaneId, string> = { top: 'Top lane', mid: 'Mid lane', bot: 'Bot lane' };

/** Mirror across the river (x = z): maps the home side onto the rival side. */
const mirrorRiver = (p: Vec2): Vec2 => [p[1], p[0]];
/** Mirror across the mid lane (x = -z): maps top onto bot. */
const mirrorMid = (p: Vec2): Vec2 => [-p[1], -p[0]];

// Fractions along each lane, measured from home: gate, tier 3, tier 2, tier 1.
const LANE_SLOTS: Record<LaneId, { role: 'gate' | 'tower'; tier: 1 | 2 | 3 | null; t: number }[]> = {
    top: [
        { role: 'gate', tier: null, t: 0.07 },
        { role: 'tower', tier: 3, t: 0.15 },
        { role: 'tower', tier: 2, t: 0.27 },
        { role: 'tower', tier: 1, t: 0.39 },
    ],
    mid: [
        { role: 'gate', tier: null, t: 0.1 },
        { role: 'tower', tier: 3, t: 0.18 },
        { role: 'tower', tier: 2, t: 0.27 },
        { role: 'tower', tier: 1, t: 0.37 },
    ],
    bot: [],
};
LANE_SLOTS.bot = LANE_SLOTS.top;

const TOWER_OFFSET = 4.4;

function laneStructure(side: Side, lane: LaneId, slot: (typeof LANE_SLOTS)[LaneId][number], index: number): LaneStructure {
    const t = side === 'home' ? slot.t : 1 - slot.t;
    const sample = sampleAlong(LANE_PATHS[lane], t);
    const forward: Vec2 = side === 'home' ? sample.dir : [-sample.dir[0], -sample.dir[1]];
    let position: Vec2 = sample.point;
    if (slot.role === 'tower' && lane !== 'mid') {
        // Side-lane towers stand on the edge facing the jungle.
        position = besideLane(sample, TOWER_OFFSET);
    } else if (slot.role === 'tower') {
        // Mid towers alternate edges between the sides, so the lane reads as point-symmetric.
        const k = side === 'home' ? TOWER_OFFSET : -TOWER_OFFSET;
        position = [sample.point[0] - sample.dir[1] * k, sample.point[1] + sample.dir[0] * k];
    }
    const random = seededRandom(index * 97 + (side === 'rival' ? 13 : 0) + lane.length);
    return {
        id: `${side}-${lane}-${slot.role === 'gate' ? 'gate' : `t${slot.tier}`}`,
        side,
        lane,
        role: slot.role,
        tier: slot.tier,
        position,
        facing: facingOf(forward),
        health: side === 'home' ? 0.82 + random() * 0.18 : 0.45 + random() * 0.4,
        poiId: null,
    };
}

function baseTowers(side: Side): LaneStructure[] {
    // Flanking the mid lane where it leaves the base.
    return [-1, 1].map((k, i) => {
        const a = -Math.PI / 4 + k * 0.62;
        const home: Vec2 = [BASE_CENTER[0] + Math.cos(a) * 6.8, BASE_CENTER[1] + Math.sin(a) * 6.8];
        return {
            id: `${side}-base-${i}`,
            side,
            lane: null,
            role: 'base-tower',
            tier: null,
            position: side === 'home' ? home : mirrorRiver(home),
            facing: side === 'home' ? -Math.PI / 4 + Math.PI / 2 : -Math.PI / 4 - Math.PI / 2,
            health: side === 'home' ? 1 : 0.9,
            poiId: null,
        };
    });
}

const LANES: LaneId[] = ['top', 'mid', 'bot'];

export const LANE_STRUCTURES: LaneStructure[] = (['home', 'rival'] as Side[]).flatMap((side) => [
    ...LANES.flatMap((lane) => LANE_SLOTS[lane].map((slot, i) => laneStructure(side, lane, slot, i))),
    ...baseTowers(side),
]);

function structureAt(side: Side, lane: LaneId, id: 'gate' | 't3' | 't2' | 't1'): LaneStructure {
    const found = LANE_STRUCTURES.find((s) => s.id === `${side}-${lane}-${id}`);
    if (!found) throw new Error(`No structure ${side}-${lane}-${id}`);
    return found;
}

// Home side, base outwards: the order content is laid along a lane.
const HOME_ORDER = ['gate', 't3', 't2', 't1'] as const;

export type Poi =
    | (PoiCommon & { kind: 'tower'; experience: Experience; order: number; structure: LaneStructure })
    | (PoiCommon & { kind: 'checkpoint'; project: Project; order: number; structure: LaneStructure })
    | (PoiCommon & { kind: 'beat'; beat: StoryBeat; structure: LaneStructure })
    | (PoiCommon & { kind: 'camp'; group: SkillGroup })
    | (PoiCommon & { kind: 'contact'; link: ContactLink })
    | (PoiCommon & { kind: 'objective'; objective: Objective });

/** Y-rotation that points an object's local +z along dir. */
function facingOf(dir: Vec2): number {
    return Math.atan2(dir[0], dir[1]);
}

function claim(structure: LaneStructure, poiId: string): LaneStructure {
    structure.poiId = poiId;
    return structure;
}

// Career up top: oldest job at the gate, newest on the front-line tower.
const careerOldestFirst = [...experiences].reverse();
const careerPois: Poi[] = careerOldestFirst.slice(0, HOME_ORDER.length).map((experience, i) => {
    const id = `career-${i}`;
    const structure = claim(structureAt('home', 'top', HOME_ORDER[i]), id);
    return { kind: 'tower', id, region: 'career', position: structure.position, label: experience.company_name, experience, order: i + 1, structure };
});

// Projects down mid: through our own gate and towers, then pushing into the rival's towers.
const MID_ORDER: [Side, 'gate' | 't3' | 't2' | 't1'][] = [
    ...HOME_ORDER.map((id) => ['home', id] as [Side, typeof id]),
    ['rival', 't1'],
    ['rival', 't2'],
    ['rival', 't3'],
    ['rival', 'gate'],
];
const projectPois: Poi[] = projects.slice(0, MID_ORDER.length).map((project, i) => {
    const id = `project-${i}`;
    const [side, slot] = MID_ORDER[i];
    const structure = claim(structureAt(side, 'mid', slot), id);
    return { kind: 'checkpoint', id, region: 'projects', position: structure.position, label: project.name, project, order: i + 1, structure };
});

const aboutPois: Poi[] = storyBeats.slice(0, HOME_ORDER.length).map((beat, i) => {
    const id = `about-${beat.id}`;
    const structure = claim(structureAt('home', 'bot', HOME_ORDER[i]), id);
    return { kind: 'beat', id, region: 'about', position: structure.position, label: beat.title, beat, structure };
});

export const skillGroups: SkillGroup[] = skills.reduce<SkillGroup[]>((groups, skill) => {
    const group = groups.find((g) => g.name === skill.type);
    if (group) group.skills.push(skill);
    else groups.push({ name: skill.type, skills: [skill] });
    return groups;
}, []);

// Jungle clearings, kept clear of the lanes and the river.
const campSpots: Vec2[] = [
    [-26, -6], [-6, -26], [-21, 9], [9, -21], [26, 6], [6, 26], [21, -9], [-9, 21],
];
const campPois: Poi[] = skillGroups.map((group, i) => ({
    kind: 'camp',
    id: `skills-${i}`,
    region: 'skills',
    position: campSpots[i % campSpots.length],
    label: group.name,
    group,
}));

const contactSpots: Vec2[] = [[-24, -24], [12, 12], [24, 24]];
const contactPois: Poi[] = contactLinks.map((link, i) => ({
    kind: 'contact',
    id: `contact-${link.id}`,
    region: 'contact',
    position: contactSpots[i % contactSpots.length],
    label: link.label,
    link,
}));

// River pits: one on each side of the river, mirror images across the mid lane.
const pitSpots: Vec2[] = [[-4, -17], [17, 4]];
const objectivePois: Poi[] = objectives.map((objective, i) => ({
    kind: 'objective',
    id: `objective-${objective.id}`,
    region: 'objectives',
    position: pitSpots[i % pitSpots.length],
    label: objective.title,
    objective,
}));

export const PIT_RADIUS = 3.4;

export const POIS: Poi[] = [...careerPois, ...projectPois, ...aboutPois, ...campPois, ...contactPois, ...objectivePois];

export interface Region {
    id: RegionId;
    title: string;
    lane: string;
    /** Where the in-world lane label stands. */
    labelAt: Vec2;
    /** Centre and size of the area the camera frames. */
    focus: Vec2;
    extent: number;
}

function frame(points: Vec2[], padding: number): { focus: Vec2; extent: number } {
    const xs = points.map((p) => p[0]);
    const zs = points.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    return {
        focus: [(minX + maxX) / 2, (minZ + maxZ) / 2],
        extent: Math.max(maxX - minX, maxZ - minZ) + padding,
    };
}

function regionFrame(id: RegionId, padding = 16) {
    return frame(POIS.filter((p) => p.region === id).map((p) => p.position), padding);
}

export const REGIONS: Region[] = [
    { id: 'base', title: 'Home base', lane: 'Base', labelAt: [-38, 27], focus: [-30, 30], extent: 44 },
    { id: 'career', title: 'Career', lane: 'Top lane', labelAt: [-38, 3], ...regionFrame('career') },
    { id: 'projects', title: 'Projects', lane: 'Mid lane', labelAt: [-20, 14], ...regionFrame('projects', 10) },
    { id: 'about', title: 'About', lane: 'Bot lane', labelAt: [14, 39], ...regionFrame('about') },
    { id: 'skills', title: 'Skills', lane: 'Jungle', labelAt: [-16, -2], ...regionFrame('skills', 12) },
    { id: 'contact', title: 'Contact', lane: 'River', labelAt: [-27, -27], ...regionFrame('contact', 14) },
    { id: 'objectives', title: 'Now', lane: 'River pits', labelAt: [-5, -11], ...regionFrame('objectives', 16) },
    { id: 'overview', title: 'Whole map', lane: 'Overview', labelAt: [0, 0], focus: [0, 0], extent: 104 },
];

export function regionById(id: RegionId): Region {
    const region = REGIONS.find((r) => r.id === id);
    if (!region) throw new Error(`Unknown region ${id}`);
    return region;
}

export function poisIn(region: RegionId): Poi[] {
    return POIS.filter((p) => p.region === region);
}

export function poiById(id: string | null): Poi | null {
    if (!id) return null;
    return POIS.find((p) => p.id === id) ?? null;
}

/** Small seeded PRNG so scattered scenery is identical on every load. */
export function seededRandom(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Jungle walls -----------------------------------------------------------------

// Drawn for the left jungle quadrant; the other three are mirror images.
const WALLS_LEFT: Vec2[][] = [
    [[-33, 4], [-28, 1], [-24, 2]],
    [[-31, -12], [-26, -14], [-21, -12], [-18, -7]],
    [[-29, 15], [-25, 18]],
    [[-16, -1], [-13, 3]],
];

export const WALL_PATHS: Vec2[][] = WALLS_LEFT.flatMap((wall) => [
    wall,
    wall.map(mirrorRiver),
    wall.map(mirrorMid),
    wall.map((p) => mirrorMid(mirrorRiver(p))),
]);

/** Rock positions along the walls, spaced evenly and kept off lanes, river and structures. */
export function wallStones(spacing: number): Vec2[] {
    const stones: Vec2[] = [];
    for (const wall of WALL_PATHS) {
        const length = pathLength(wall);
        const count = Math.max(2, Math.round(length / spacing) + 1);
        for (let i = 0; i < count; i++) {
            const { point } = sampleAlong(wall, i / (count - 1));
            if (isOpenGround(point, 0.4)) stones.push(point);
        }
    }
    return stones;
}

export function distanceToWalls(p: Vec2): number {
    return Math.min(...WALL_PATHS.map((wall) => distanceToPath(p, wall)));
}

// Tall grass -------------------------------------------------------------------

export interface GrassPatch {
    center: Vec2;
    radius: number;
}

// Left jungle quadrant again, mirrored to the other three.
const GRASS_LEFT: GrassPatch[] = [
    { center: [-9, 0], radius: 2.6 }, // where the mid lane meets the river bank
    { center: [-34, -22], radius: 2.4 }, // inside edge of the top lane
    { center: [-13, -6], radius: 2.2 }, // river bank
];

export const GRASS_PATCHES: GrassPatch[] = GRASS_LEFT.flatMap((g) => [
    g,
    { ...g, center: mirrorRiver(g.center) },
    { ...g, center: mirrorMid(g.center) },
    { ...g, center: mirrorMid(mirrorRiver(g.center)) },
]).filter(
    (g) =>
        POIS.every((poi) => distance(poi.position, g.center) > g.radius + 3.5) &&
        LANE_STRUCTURES.every((s) => distance(s.position, g.center) > g.radius + 3.5),
);

export function isInTallGrass(x: number, z: number): boolean {
    return GRASS_PATCHES.some((g) => Math.hypot(g.center[0] - x, g.center[1] - z) < g.radius);
}

/** True if a spot is clear of lanes, the river, the bases and every structure. */
export function isOpenGround(p: Vec2, margin: number): boolean {
    for (const path of Object.values(LANE_PATHS)) {
        if (distanceToPath(p, path) < LANE_WIDTH / 2 + margin) return false;
    }
    if (distanceToPath(p, RIVER_PATH) < RIVER_WIDTH / 2 + 1.5 + margin) return false;
    if (distance(p, BASE_CENTER) < BASE_RADIUS + 3 + margin) return false;
    if (distance(p, RIVAL_CENTER) < RIVAL_RADIUS + 3 + margin) return false;
    for (const poi of POIS) {
        if (distance(p, poi.position) < 4.5 + margin) return false;
    }
    for (const structure of LANE_STRUCTURES) {
        if (distance(p, structure.position) < 4.5 + margin) return false;
    }
    return Math.abs(p[0]) < MAP_SIZE / 2 - 2 && Math.abs(p[1]) < MAP_SIZE / 2 - 2;
}
